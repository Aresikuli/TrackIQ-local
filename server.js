import express from 'express'
import multer from 'multer'
import { existsSync, createReadStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { createInterface } from 'node:readline'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { profile, levels } from './src/sports.js'
import { analyze } from './src/analysis.js'
if (!existsSync('pose.task') || !existsSync('dist/index.html')) {
  console.error('Completa il setup con npm run setup, poi esegui npm start.')
  process.exit(1)
}
const python =
  process.env.PYTHON ||
  (process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')
const run = promisify(execFile),
  app = express()
const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 100 * 1024 ** 2, files: 1, fields: 3 },
})
app.disable('x-powered-by')
const port = Number(process.env.PORT || 3031)
const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`])
app.use((req, res, next) => {
  const host = req.get('host')
  const origin = req.get('origin')
  if (!hosts.has(host) || (origin && origin !== 'http://' + host))
    return res.status(403).json({ error: 'TrackIQ accetta richieste solo da questo computer.' })
  res.set(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self'; media-src 'self' blob:; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'",
  )
  next()
})
app.use(express.static('dist'))
let busy = false
let worker, idleTimer
function stopWorker() {
  clearTimeout(idleTimer)
  worker?.kill()
  worker = null
}
function extract(path, audio, anchors, signal) {
  signal.throwIfAborted()
  clearTimeout(idleTimer)
  if (!worker) {
    worker = spawn(python, ['measure.py', '--worker'], {
      stdio: ['pipe', 'pipe', 'inherit'],
    })
    const child = worker
    child.lines = createInterface({ input: child.stdout })
    const reset = () => {
      if (worker === child) worker = null
    }
    child.on('exit', reset)
    child.on('error', reset)
    child.stdin.on('error', () => child.kill())
  }
  const proc = worker
  return new Promise((resolve, reject) => {
    const timer = setTimeout(cancel, 180000)
    function cleanup() {
      clearTimeout(timer)
      proc.off('exit', fail)
      proc.off('error', fail)
      proc.lines.off('line', result)
      signal.removeEventListener('abort', cancel)
    }
    function fail() {
      cleanup()
      reject(new Error('Misura non disponibile'))
    }
    function cancel() {
      stopWorker()
      fail()
    }
    function result(raw) {
      cleanup()
      idleTimer = setTimeout(stopWorker, 90000).unref()
      try {
        const data = JSON.parse(raw)
        if (data.error) throw Error('Clip non decodificabile')
        resolve(data)
      } catch (e) {
        reject(e)
      }
    }
    proc.once('error', fail)
    proc.once('exit', fail)
    proc.lines.once('line', result)
    signal.addEventListener('abort', cancel, { once: true })
    proc.stdin.write(JSON.stringify({ path, audio, anchors }) + '\n')
  })
}
process.on('exit', stopWorker)

const fileArgs = [
  '-v',
  'error',
  '-protocol_whitelist',
  'file,pipe',
  '-format_whitelist',
  'mov,matroska,webm,avi,mpeg,mpegts,asf',
]
app.post(
  '/api/analyze',
  (req, res, next) => {
    req.started = performance.now()
    next()
  },
  upload.single('video'),
  async (req, res) => {
    const src = req.file?.path
    if (!src) return res.json({ error: 'Seleziona un video.' })
    const abort = new AbortController()
    const { signal } = abort
    res.once('close', () => {
      if (!res.writableFinished) abort.abort()
    })
    let dir,
      acquired = false
    try {
      if (busy) return res.json({ error: 'Analisi già in corso. Riprova tra poco.' })
      busy = acquired = true
      const { event, level } = req.body
      profile(event)
      if (!levels.includes(level)) return res.json({ error: 'Livello non valido.' })

      const { stdout } = await run(
        'ffprobe',
        [
          ...fileArgs,
          '-of',
          'json',
          '-show_entries',
          'format=format_name,duration:stream=codec_type,codec_name,start_time,duration,pix_fmt,nb_frames,avg_frame_rate,r_frame_rate,sample_aspect_ratio,width,height:stream_side_data=rotation',
          src,
        ],
        { timeout: 10000, signal },
      )
      const meta = JSON.parse(stdout),
        stream = meta.streams.find((s) => s.codec_type === 'video')
      const duration = Math.max(Number(meta.format.duration), Number(stream?.duration) || 0)
      if (
        !(duration >= 0.4 && duration <= 30) ||
        !stream ||
        stream.width * stream.height > 17000000
      )
        return res.json({ error: 'Scegli un video da 0,4 a 30 secondi, fino al 4K.' })
      const anchors = JSON.parse(req.body.anchors || '[]')
      if (
        !Array.isArray(anchors) ||
        anchors.length > 20 ||
        anchors.some(
          (a) =>
            ![a.x, a.y, a.t, a.size].every(Number.isFinite) ||
            a.x < 0 ||
            a.x > 1 ||
            a.y < 0 ||
            a.y > 1 ||
            a.size < 0.08 ||
            a.size > 1 ||
            a.t < 0 ||
            a.t > duration + 0.1,
        )
      )
        return res.json({ error: 'Selezione atleta non valida.' })
      anchors.sort((a, b) => a.t - b.t)
      const [num, den] = stream.avg_frame_rate.split('/').map(Number)
      const fps = Math.max(1, Math.min(120, num / den || 30))
      const audio = meta.streams.find((s) => s.codec_type === 'audio')
      const native =
        req.file.mimetype === 'video/mp4' &&
        meta.format.format_name.includes('mp4') &&
        stream.codec_name === 'h264' &&
        stream.pix_fmt === 'yuv420p' &&
        (!audio || (audio.codec_name === 'aac' && Math.abs(+audio.start_time) < 0.01)) &&
        (!stream.sample_aspect_ratio || stream.sample_aspect_ratio === '1:1') &&
        Math.max(stream.height, stream.width) <= 1920 &&
        !stream.side_data_list?.some((s) => s.rotation) &&
        stream.avg_frame_rate === stream.r_frame_rate &&
        +stream.start_time === 0 &&
        +stream.nb_frames >= 4 &&
        Math.abs(+stream.nb_frames / fps - duration) < 0.02
      let out = src
      if (!native) {
        dir = await mkdtemp(path.join(os.tmpdir(), 'tiq-'))
        out = path.join(dir, 'clip.mp4')
        await run(
          'ffmpeg',
          [
            ...fileArgs,
            '-threads',
            '2',
            '-i',
            src,
            '-map',
            '0:v:0',
            '-map',
            '0:a:0?',
            '-map_metadata',
            '-1',
            '-t',
            '30',
            '-vf',
            "scale=w='min(iw,1280)':h='min(ih,1280)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,fps=" +
              fps,
            '-pix_fmt',
            'yuv420p',
            '-preset',
            'veryfast',
            '-threads',
            '2',
            '-c:v',
            'libx264',
            '-g',
            '20',
            '-crf',
            '21',
            '-c:a',
            'aac',
            '-ac',
            '1',
            '-movflags',
            '+faststart',
            out,
          ],
          { timeout: 100000, signal },
        )
      }
      const prepared = performance.now()
      const data = await extract(out, !!audio, anchors, signal)
      if (data.poses.length < 2)
        return res.json({ error: 'Troppi pochi fotogrammi per l’analisi.' })
      if (anchors.length && data.tracking.coverage < 5)
        return res.json({
          error: 'Atleta perso. Segna il busto anche in altri istanti e regola il riquadro.',
        })
      const measured = performance.now()
      const report = analyze(data, event, level)
      const mediaBytes = native ? 0 : (await stat(out)).size
      const stats = {
        ms: Math.round(performance.now() - req.started),
        prepareMs: Math.round(prepared - req.started),
        poseMs: Math.round(measured - prepared),
        mediaBytes,
        native,
        sourceBytes: req.file.size,
      }
      // Length-prefixed metadata followed by an optional binary MP4. No Base64 copies.
      const metadata = Buffer.from(JSON.stringify({ data, report, stats }))
      const prefix = Buffer.alloc(4)
      prefix.writeUInt32BE(metadata.length)
      res.set({
        'Content-Type': 'application/octet-stream',
        'Cache-Control': 'no-store',
        'Content-Length': String(metadata.length + 4 + mediaBytes),
      })
      res.write(prefix)
      res.write(metadata)
      if (native) res.end()
      else await pipeline(createReadStream(out), res, { signal })
    } catch (e) {
      if (res.headersSent || signal.aborted) return res.destroy()
      res.json({
        error:
          'Impossibile elaborare il video. Controlla il formato o riprova con una clip più breve.',
      })
    } finally {
      if (acquired) busy = false
      await rm(src, { force: true })
      if (dir) await rm(dir, { recursive: true, force: true })
    }
  },
)
app.use((err, req, res, next) =>
  res.json({ error: 'Caricamento non valido. Limite di 100 MB per clip.' }),
)
app.listen(port, '127.0.0.1', () => console.log('TrackIQ Local · http://127.0.0.1:' + port))
