import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { groups } from './src/sports.js'
import { analyze, frameTime } from './src/analysis.js'
import {
  motion,
  checkpoints,
  compareAt,
  editedPose,
  matchDrawing,
  sample,
  sub,
} from './src/motion.js'
import { estimate } from './src/cost.js'

const data = JSON.parse(readFileSync('src/data/jump.json'))
const times = [84, 161, 176, 197].map((n) => n / 60)
const clip = { data, event: 'Salto in lungo', report: { times } }
const sequence = checkpoints({
  ...clip,
  extras: [
    { name: 'primo', t: 1.4 },
    { name: 'bordo', t: 2 },
  ],
})
assert.equal(sequence.length, 5)
assert.equal(sequence[1].phase, 0)
assert.match(sequence[0].name, /primo/)
const base = analyze(data, clip.event, 'Master').times
assert.ok(Math.abs(base[1] - times[1]) < 0.15 && Math.abs(base[3] - times[3]) < 0.15)
assert.deepEqual(
  analyze({ ...data, duration: data.duration + 3 }, clip.event, 'Master').times,
  base,
)
assert.equal(estimate({ reused: true }).total, 0)
assert.ok(Math.abs(estimate({ ms: 5000, bytes: 1024 ** 3 }).total - 0.1202654) < 1e-10)
const at = times[1]
const original = sample(data, at)
const angle = { t: at, tool: 'angle', pts: [7, 9, 11].map((i) => original[i].slice(0, 2)) }
angle.pts[1][0] += 0.009
angle.binding = matchDrawing(angle, clip, at)
assert.deepEqual(angle.binding.indices, [7, 9, 11])
const amended = { ...clip, drawings: [angle] }
assert.equal(editedPose(amended, at)[9][0], angle.pts[1][0])
assert.deepEqual(editedPose(amended, at + 0.18), sample(data, at + 0.18))
assert.notDeepEqual(motion(amended, at).self, motion(clip, at).self)
assert.deepEqual(editedPose({ ...clip, drawings: [angle, angle] }, at), editedPose(amended, at))
assert.ok(compareAt(clip, { t: at, phase: 1 }).ghost > compareAt(clip, { t: at, phase: 1 }).athlete)
assert.equal(motion({ ...clip, data: { ...data, poses: [[], [], []] } }, 0), null)
for (const event of groups.flatMap((group) => group.slice(2))) {
  for (const t of [...times, 2.88, 3.15]) {
    const pose = motion({ ...clip, event }, t)
    for (const key of ['self', 'ghost', 'overlay'])
      assert.ok(pose[key].flat().every(Number.isFinite))
    for (const body of [pose.self, pose.ghost]) {
      for (const [a, b, l] of [
        [7, 9, 0.431],
        [8, 10, 0.431],
        [10, 12, 0.426],
        [1, 3, 0.299],
        [4, 6, 0.25],
      ]) {
        assert.ok(Math.abs(Math.hypot(...sub(body[a], body[b])) - l) < 1e-6)
      }
    }
  }
}
console.log('Pose, segmenti, modifiche, checkpoint, costo e 23 discipline OK')
const browser = await chromium.launch({
  // Use Chromium's GPU compositor with a software GL driver on headless Linux.
  args: ['--enable-gpu', '--enable-gpu-rasterization', '--use-angle=swiftshader'],
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const page = await browser.newPage({ viewport: { width: 1366, height: 850 } })
const issues = []
page.setDefaultTimeout(30000)
page.on('pageerror', (err) => issues.push(err.message))
page.on('console', (m) => {
  if (['warning', 'error'].includes(m.type())) issues.push(m.text())
})
const btn = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => btn(name).click()
const ready = () =>
  page.waitForFunction(() => {
    const v = document.querySelector('.player video')
    return v?.readyState >= 2 && !v.seeking && v.currentTime > 0
  })
const position = async (t) => {
  await page.waitForFunction((t) => {
    const v = document.querySelector('.player video')
    return v.paused && !v.seeking && Math.abs(v.currentTime - t) < 0.003
  }, t)
}
const route = 'http://127.0.0.1:3031/'
const upload = async (file) => {
  await click('Nuova analisi')
  await page.locator('input[type=file]').setInputFiles(file)
  await page.waitForFunction(
    () => document.querySelector('.targetFrame') || document.querySelector('.rights'),
  )
  await page.waitForFunction(() => document.querySelector('.targetFrame video')?.readyState >= 2)
  if (await page.locator('.rights input').count()) await page.locator('.rights input').check()
  await click('Avvia analisi')
  await page.locator('dialog').waitFor({ state: 'detached', timeout: 90000 })
  await ready()
}
const resize = async (width) => {
  await page.setViewportSize({ width, height: 844 })
  await page.waitForTimeout(100)
  const w = await page.evaluate(() => document.documentElement.scrollWidth)
  assert.equal(w, width)
}
try {
  await page.goto(route)
  await ready()
  await click('Misura angolo')
  const canvas = page.locator('.viewport>canvas')
  const box = await canvas.boundingBox()
  for (const [x, y] of [
    [0.456, 0.525],
    [0.526, 0.661],
    [0.523, 0.842],
  ])
    await canvas.click({ position: { x: x * box.width, y: y * box.height } })
  const bind = page.locator('.bindLine')
  assert.match(await bind.innerText(), /Applica al 3D.*destro/)
  await bind.click()
  assert.match(await bind.innerText(), /Scollega/)
  await click('Atleta 3D')
  const model = page.locator('.modelView canvas')
  await model.waitFor()
  assert.ok(await model.evaluate((el) => !!el.getContext('webgl2')))
  const area = await model.boundingBox()
  await page.mouse.move(area.x + 190, area.y + 100)
  await page.mouse.down()
  await page.mouse.move(area.x + 325, area.y + 110, { steps: 5 })
  await page.mouse.up()
  await page.locator('.orbit').click()
  await click('Video')
  await bind.click()
  await click('Annulla disegno')
  await click('Report')
  await page.locator('.demoCard').last().click()
  await ready()
  await click('Coach')
  await click('Inizia percorso')
  await position(times[0])
  await page.locator('.modelView.ghost canvas').waitFor()
  await page.locator('.guideOptions input').focus()
  await page.keyboard.press('End')
  assert.equal(await model.evaluate((n) => n.style.opacity), '0.95')
  await click('Zoom')
  await click('Separa')
  await page.locator('.modelView.split canvas').waitFor()
  assert.match(await page.locator('.viewport').evaluate((v) => v.style.transform), /1.5/)
  await click('Zoom')
  await click('Zoom')
  await click('Ripristina zoom')
  await click('Continua')
  await position(times[1])
  assert.equal(await page.locator('.lesson h2').innerText(), 'Stacco')
  assert.equal(await page.locator('.compareAngles b').count(), 2)
  await click('Sovrapponi')
  await click('Continua')
  await position(times[2])
  await click('Continua')
  await position(times[3])
  await click('Ricomincia')
  await position(times[0])
  await click('Esercizi')
  await page.locator('.taskItem').first().click()
  assert.equal(await page.locator('.taskItem.done').count(), 1)
  await click('Ritmo')
  await page.locator('.audioList button').first().click()
  await click('Tecnica')
  await click('Checkpoint 2 · Stacco')
  await page.locator('.priority').click()
  await position(frameTime(2.73, data))
  await click('Gestisci marker')
  await page.getByPlaceholder('Nome del marker').fill('Spinta')
  await page.getByPlaceholder('Nome del marker').press('Enter')
  assert.equal(await page.locator('.walk>div button').count(), 5)
  await click('Atleta 3D')
  await click('Checkpoint 2 · Stacco')
  await click('Continua')
  await position(frameTime(2.73, data))
  assert.equal(await page.locator('.lesson h2').innerText(), 'Spinta')
  await click('Pause attive')
  await click('Fantasma')
  assert.ok(await btn('Pause disattivate').isVisible())
  for (const w of [320, 375, 430, 768, 930, 1024, 1366]) await resize(w)
  await resize(375)
  await click('Inizia percorso')
  await click('Continua')
  await position(times[1])
  await click('Separa')
  await resize(320)
  await click('Atleta 3D')
  await resize(375)
  await click('Report')
  console.log('WebGL, disegno, rotazione, fantasma, tappe, audio, esercizi e mobile OK')
  await click('Metriche')
  const price = page.locator('.costs summary')
  await price.click()
  const originalPrice = await price.innerText()
  await click('Con conversione')
  assert.notEqual(await price.innerText(), originalPrice)
  await resize(320)
  await resize(1280)
  let posts = 0
  page.on('request', (req) => {
    if (req.url().endsWith('/api/analyze')) posts++
  })
  const filename = 'public/clips/start.mp4'
  await upload(filename)
  await click('Metriche')
  await page.locator('.costs summary').click()
  assert.match(await page.locator('.costs').innerText(), /MP4 originale/)
  await page.locator('.costs input').fill('4000')
  await click('A · Inizio')
  await click('Fotogramma successivo')
  await click('B · Fine')
  const interval = await page.locator('.segmentBar span').innerText()
  await click('Cambia disciplina o livello')
  await click('Field Events · Salti e lanci')
  await click('Master')
  await click('Ricalcola')
  assert.equal(await page.locator('.segmentBar span').innerText(), interval)
  await ready()
  await click('Metriche')
  await page.locator('.costs summary').click()
  assert.match(await page.locator('.costs').innerText(), /già disponibili/)
  await upload(filename)
  assert.equal(posts, 1)
  await click('Coach')
  await click('Inizia percorso')
  await model.waitFor()
  await click('Report')
  const temp = '/tmp/trackiq-empty.webm'
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-f',
    'lavfi',
    '-i',
    'color=blue:size=352x288:rate=25',
    '-t',
    '1',
    '-an',
    '-c:v',
    'libvpx',
    temp,
  ])
  await upload(temp)
  await click('Metriche')
  await page.locator('.costs summary').click()
  assert.match(await page.locator('.costs').innerText(), /Video convertito/)
  await click('Fantasma')
  await page.locator('.modelView .noPose').waitFor()
  await click('Ritmo')
  assert.match(await page.locator('.coachSection').innerText(), /Traccia audio assente/)
  assert.equal(posts, 2)
  console.log('Costo, ricalcolo, deduplicazione, WebM e gestione dati assenti OK')
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name === 'webgl2' ? null : original.call(this, name, ...args)
    }
  })
  await page.reload()
  await ready()
  await click('Atleta 3D')
  await model.waitFor()
  await page.waitForFunction(() => document.querySelector('.modelView canvas')?.width > 300)
  assert.ok(await model.evaluate((el) => !!el.getContext('2d')))
  console.log('Modalità senza WebGL2 OK')
  assert.deepEqual(issues, [])
  console.log('Console browser OK')
} catch (err) {
  console.error(err, issues.map((x) => x.slice(0, 155)).slice(0, 5))
  await page.screenshot({ path: '/tmp/coach-error.jpg', quality: 90, fullPage: true })
  process.exitCode = 1
} finally {
  await browser.close()
}
