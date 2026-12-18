import {
  Repeat,
  Box,
  Video,
  Ghost,
  Sparkles,
  Columns2,
  Combine,
  ListRestart,
  ArrowRight,
  Link2,
  Unlink,
  CirclePause,
} from 'lucide-react'
import { checkpoints, editedPose, matchDrawing, poseQuality } from './motion'
import { lesson } from './Coach'
const Scene = React.lazy(() => import('./Scene'))
import React, { useEffect, useRef, useState, useMemo, useLayoutEffect } from 'react'
import {
  Play,
  Pause,
  StepBack,
  StepForward,
  ZoomIn,
  ZoomOut,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Undo2,
  Minus,
  Axis3d,
  Waypoints,
  ChevronDown,
  Flag,
  PersonStanding,
  Plus,
  Check,
  X,
} from 'lucide-react'
import { angle, clamp, frameTime, stamp, analyze } from './analysis'
import { profile } from './sports'

export function IconButton({ title, children, active = false, ...props }) {
  return (
    <button
      type="button"
      className={'icon ' + (active ? 'active' : '')}
      aria-label={title}
      title={title}
      {...props}
    >
      {children}
    </button>
  )
}
function AngleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 19H3L15 3M12 19a9 9 0 0 0-3.6-7.2" />
    </svg>
  )
}
function paint(canvas, pose, drawings, guide, aspect) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  if (!w || !h) return
  canvas.width = w * 2
  canvas.height = h * 2
  const c = canvas.getContext('2d')
  c.scale(2, 2)
  const scale = clamp(w / 760, 1.3) * 0.65 + 0.35
  c.lineCap = c.lineJoin = 'round'
  const white = '#fff',
    orange = '#ff692b',
    gold = '#ffd34d'
  const point = ([x, y]) => [x * w, y * h]
  function line(a, b, color = orange, width = 2.8) {
    c.beginPath()
    c.strokeStyle = color
    c.lineWidth = width * scale
    c.moveTo(...a)
    c.lineTo(...b)
    c.stroke()
  }
  function dot(a, color = orange) {
    c.beginPath()
    c.arc(...a, 4.7 * scale, 0, Math.PI * 2)
    c.fillStyle = white
    c.fill()
    c.lineWidth = 1.8 * scale
    c.strokeStyle = color
    c.stroke()
  }
  function measure(a, b, d, dir) {
    const alpha = Math.atan2(a[1] - b[1], a[0] - b[0]),
      beta = Math.atan2(d[1] - b[1], d[0] - b[0])
    c.beginPath()
    c.moveTo(...b)
    c.arc(...b, 22 * scale, alpha, beta, Math.sin(beta - alpha) < 0)
    c.fillStyle = '#ffb43155'
    c.fill()
    c.strokeStyle = gold
    c.lineWidth = 2 * scale
    c.stroke()
    const text = angle(a, b, d) + '°'
    const x = Math.max(24, Math.min(w - 24, b[0] + dir * 56 * scale)),
      y = Math.max(15, Math.min(h - 15, b[1] - 6 * scale))
    c.save()
    c.translate(x, y)
    c.scale(scale, scale)
    c.fillStyle = '#101216e8'
    c.beginPath()
    c.roundRect(-23, -13, 46, 26, 6)
    c.fill()
    c.font = 'bold 15px Inter Variable, sans-serif'
    c.textAlign = 'center'
    c.fillStyle = gold
    c.fillText(text, 0, 5)
    c.restore()
  }
  if (pose?.length) {
    const p = pose.map(point)
    const hip = [(p[7][0] + p[8][0]) / 2, (p[7][1] + p[8][1]) / 2]
    const top = [(p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2]
    c.save()
    c.shadowColor = '#25211c99'
    c.shadowBlur = 5
    c.setLineDash([6, 5])
    line([hip[0], h * 0.07], [hip[0], h * 0.935], '#ffffffdc', 1.6)
    c.setLineDash([])
    const nodes = [top, hip]
    const side = p[9][0] > p[10][0] ? 0 : 1
    for (const s of [0, 1]) {
      for (const [a, i, j] of [
        [top, 3 + s, 5 + s],
        [hip, 9 + s, 11 + s],
      ]) {
        if (pose[i][2] < 0.25) continue
        line(a, p[i])
        nodes.push(p[i])
        if (
          pose[j][2] > 0.5 &&
          !(i <= 4 && Math.hypot(p[j][0] - top[0], p[j][1] - top[1]) < h * 0.09)
        ) {
          line(p[i], p[j])
          nodes.push(p[j])
        }
      }
    }
    line(hip, top)
    if (pose[9 + side][2] > 0.5 && pose[11 + side][2] > 0.5)
      measure(hip, p[9 + side], p[11 + side], 1)
    nodes.forEach((p) => dot(p))
    c.restore()
  }
  for (const { tool, pts } of [...drawings, guide]) {
    const p = pts.map(point)
    if (tool === 'vertical' && p.length) {
      c.setLineDash([6, 5])
      line([p[0][0], 0], [p[0][0], h], gold)
      c.setLineDash([])
    }
    for (let i = 1; i < p.length; i++) line(p[i - 1], p[i], gold)
    if (tool === 'angle' && p.length === 3) measure(...p, 1)
    p.forEach((a) => dot(a, gold))
  }
}
function Wave({ data, time, times, phases, seek, extras, segment }) {
  const ref = useRef()
  const width = useSize(ref)
  const { duration, wave, peaks } = data
  const count = Math.max(30, Math.floor(width / 3.6))
  const bars = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const start = Math.floor((wave.length * i) / count),
          end = Math.ceil((wave.length * (i + 1)) / count)
        return Math.max(0.035, ...wave.slice(start, end))
      }),
    [wave, count],
  )
  // Two cached layers share the same cursor. Only the clip edge changes on playback.
  const strokes = useMemo(
    () => bars.map((a, i) => <i key={i} style={{ height: a * 100 + '%' }} />),
    [bars],
  )
  const x = (sec) => (100 * sec) / duration + '%'
  function scrub(e) {
    const r = ref.current.getBoundingClientRect()
    seek(clamp((e.clientX - r.left) / r.width) * duration)
  }
  const ticks = width < 450 ? 4 : 8
  return (
    <div className="timeline" ref={ref}>
      <div className="ruler">
        {Array.from({ length: ticks + 1 }, (_, i) => (
          <span key={i}>{((i * duration) / ticks).toFixed(1)}s</span>
        ))}
      </div>
      <div
        className="wave"
        role="slider"
        aria-label="Posizione video"
        aria-valuenow={time}
        aria-valuemin={0}
        aria-valuemax={duration}
        aria-valuetext={stamp(time)}
        onKeyDown={(e) => {
          if (e.key === 'Home' || e.key === 'End') {
            e.preventDefault()
            seek(e.key === 'Home' ? 0 : duration)
          }
        }}
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          scrub(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e)
        }}
      >
        {wave.length ? (
          <>
            <div className="strokes">{strokes}</div>
            <div
              className="strokes listened"
              style={{ clipPath: 'inset(0 ' + x(duration - time) + ' 0 0)' }}
            >
              {strokes}
            </div>
          </>
        ) : (
          <small>Traccia audio assente</small>
        )}
        {segment && (
          <div
            className="selectionBand"
            style={{ left: x(segment.a), width: x((segment.b ?? segment.a) - segment.a) }}
          />
        )}
        <div className="cursor" style={{ left: x(time) }} />
      </div>
      {peaks.map((t, i) => (
        <button
          className="peak"
          key={i}
          title={'Picco audio · ' + stamp(t)}
          aria-label={'Picco audio ' + stamp(t)}
          style={{ left: x(t) }}
          onClick={() => seek(t)}
        />
      ))}
      {[...times, ...extras.map((e) => e.t)].map((t, i) => {
        const label = phases[i] || extras[i - times.length]?.name
        const tight = times.some(
          (u, k) =>
            k !== i &&
            (Math.abs(t - u) * width) / duration <
              Math.max(
                40,
                (label.length + (phases[k]?.length || 0)) * (width < 450 ? 2.45 : 3.1) + 6,
              ),
        )
        const pad = tight ? 7 : Math.min(49, label.length * 3.2)
        const offset =
          Math.min(width - pad, Math.max(pad, (t / duration) * width)) - (t / duration) * width
        return (
          <button
            key={i}
            className={'phase ' + (i >= times.length ? 'custom' : '')}
            title={label + ' · ' + stamp(t)}
            aria-label={label + ' ' + stamp(t)}
            style={{ left: x(t) }}
            onClick={() => seek(t)}
          >
            <i />
            <span style={{ marginLeft: offset * 2 }}>
              {i >= times.length ? '' : tight ? i + 1 : label}
            </span>
          </button>
        )
      })}
    </div>
  )
}
function useSize(ref) {
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const obs = new ResizeObserver(() => setWidth(ref.current?.clientWidth || 0))
    obs.observe(ref.current)
    return () => obs.disconnect()
  }, [])
  return width
}
export function Player({ clip, update, control, notify, coaching, coach, setMark }) {
  const { data, report, event, level, url, cover, at = 0, drawings = [], extras = [] } = clip
  const { fps, duration, aspect } = data
  const phases = report.phases || profile(event).phases
  const video = useRef(),
    box = useRef(),
    canvas = useRef(),
    stage = useRef()
  const [mode, view] = useState('video'),
    [alpha, setAlpha] = useState(0.56)
  const { segment } = clip
  const [repeat, setRepeat] = useState(false)
  const [guided, guideOn] = useState(coaching)
  const marks = useMemo(() => checkpoints(clip), [report, clip.extras])
  const checkpointStop = useRef(null)
  const isScene = mode !== 'video'
  const [ready, setReady] = useState(false)
  const [time, setTime] = useState(at),
    [playing, play] = useState(false),
    [rate, speed] = useState(1),
    [mute, muteIt] = useState(false)
  const [pose, showPose] = useState(data.poses.some((p) => p.length))
  const [zoom, setZoom] = useState(1),
    [center, setCenter] = useState([0.5, 0.5]),
    [full, setFull] = useState(false)
  const [tool, choose] = useState(''),
    [pts, points] = useState([]),
    [menu, popup] = useState(''),
    [name, setName] = useState('')
  const [size, resize] = useState([0, 0])
  useLayoutEffect(() => {
    const obs = new ResizeObserver(([{ contentRect: r }]) => resize([r.width, r.height]))
    obs.observe(stage.current)
    return () => obs.disconnect()
  }, [])
  const mediaWidth = Math.min(size[0] * (mode === 'split' ? 0.5 : 1), size[1] * aspect)
  const next = useRef(at),
    drag = useRef(null)
  const frame = Math.min(Math.round(time * fps), Math.round(duration * fps) - 1)
  const currentPose = useMemo(() => editedPose(clip, time), [clip, time])
  const index = Math.max(
    0,
    marks.findLastIndex((m) => m.t <= time + 0.0001),
  )
  const active = marks[index]
  const atMark = Math.abs(active.t - time) < 0.001
  // The drawing position is relative to the uncropped frame, also when zoomed.
  const legacy = drawings.some((d) => d.t == null && !d.binding)
  const matches = useMemo(
    () =>
      mode === 'video'
        ? drawings
            .map((drawing, i) => ({
              drawing,
              i,
              match: drawing.binding || matchDrawing(drawing, clip, time),
            }))
            .filter((item) => item.match)
            .reverse()
        : [],
    [mode, clip, legacy ? time : null],
  )
  const [picked, pick] = useState(null)
  const binding = matches.find((item) => item.drawing === picked) || matches[0]
  useLayoutEffect(() => setMark(index), [index])
  function setMode(id) {
    video.current?.pause()
    choose('')
    points([])
    popup('')
    view(id)
    if (id === 'model' || mode === 'model') setZoom(1)
    if (id !== 'video' && !coaching) {
      coach(true)
      setRepeat(false)
      guideOn(true)
    }
  }
  function startGuide() {
    setRepeat(false)
    if (mode === 'video') setMode('ghost')
    guideOn(true)
    seek(marks[0].t)
  }
  function toggleCoach() {
    if (coaching) {
      exitCoach()
      coach(false)
    } else {
      video.current.pause()
      setRepeat(false)
      guideOn(true)
      coach(true)
    }
  }
  function exitCoach() {
    guideOn(false)
    checkpointStop.current = null
    setMode('video')
  }
  const guide = { tool, pts }
  const seek = (t) => {
    const v = video.current
    checkpointStop.current = null
    v.pause()
    const dest = frameTime(t, data)
    if (repeat && (dest < segment.a || dest >= segment.b)) setRepeat(false)
    next.current = dest
    setTime(dest)
    v.currentTime = dest + 0.001
    points([])
  }
  function boundary(end) {
    video.current.pause()
    setRepeat(false)
    const t = frameTime(time, data)
    update({
      segment: end ? { ...segment, b: t } : { a: t, b: segment?.b > t ? segment.b : undefined },
    })
  }
  function toggleRepeat() {
    video.current.pause()
    if (!repeat) {
      guideOn(false)
      seek(segment.a)
      video.current.play().catch(() => notify('Riproduzione non disponibile'))
    }
    setRepeat(!repeat)
  }
  function toggle() {
    const v = video.current
    if (v.paused) {
      if (repeat && (time < segment.a || time >= segment.b)) seek(segment.a)
      else if (!repeat && time >= frameTime(duration, data)) seek(0)
      checkpointStop.current = guided
        ? (marks.find((m) => m.t > next.current + 0.001)?.t ?? null)
        : null
      v.play().catch(() => {})
    } else v.pause()
  }
  const step = (n) => seek(frameTime(next.current, data) + n / fps)
  useLayoutEffect(() => {
    control.current = {
      seek,
      exitCoach,
      startGuide,
      pause: () => video.current?.pause(),
      time: () => next.current,
    }
    return () => {
      control.current = null
    }
  })
  useLayoutEffect(() => {
    paint(
      canvas.current,
      pose && mode === 'video' ? currentPose : null,
      mode === 'video' ? drawings : [],
      guide,
      aspect,
    )
  }, [mode, mode === 'video' ? frame : null, pose, tool, pts, clip.drawings, size, full, zoom])
  useEffect(() => {
    if (!playing) return
    let id
    const v = video.current
    function stop(t) {
      if (repeat && t >= segment.b) {
        if (!v.seeking) {
          v.currentTime = segment.a + 0.001
          next.current = segment.a
          setTime(segment.a)
        }
        return false
      }
      const target = checkpointStop.current
      if (target == null || t + 0.0002 < target) return false
      seek(target)
      return true
    }
    const timer =
      !repeat && checkpointStop.current == null
        ? null
        : setInterval(() => {
            if (!v.paused) stop(v.currentTime)
          }, 18)
    const schedule = () => {
      id = v.requestVideoFrameCallback
        ? v.requestVideoFrameCallback(loop)
        : requestAnimationFrame(loop)
    }
    function loop(now, metadata) {
      if (v.paused) return
      if (stop(metadata?.mediaTime ?? v.currentTime)) return
      next.current = frameTime(metadata?.mediaTime ?? v.currentTime, data)
      setTime(next.current)
      schedule()
    }
    schedule()
    return () => {
      clearInterval(timer)
      v.cancelVideoFrameCallback ? v.cancelVideoFrameCallback(id) : cancelAnimationFrame(id)
    }
  }, [playing, repeat, segment])
  useEffect(() => {
    function key(e) {
      if (document.querySelector('dialog[open]') || e.target.matches('input,select,textarea'))
        return
      if (e.code === 'Escape') {
        popup('')
        choose('')
        points([])
        setFull(false)
      }
      if (e.code === 'Space' && !e.target.matches('button')) {
        e.preventDefault()
        toggle()
      }
      if (['ArrowRight', 'ArrowLeft'].includes(e.code)) {
        e.preventDefault()
        step(e.code === 'ArrowRight' ? 1 : -1)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  function select(id) {
    video.current.pause()
    choose(id === tool ? '' : id)
    points([])
    popup('')
  }
  function draw(e) {
    const r = canvas.current.getBoundingClientRect()
    if (!tool) {
      if (zoom === 1) toggle()
      else {
        drag.current = [e.clientX, e.clientY, ...center]
        canvas.current.setPointerCapture(e.pointerId)
      }
      return
    }
    const nextPts = [...pts, [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]]
    if (nextPts.length >= { vertical: 1, line: 2, angle: 3, path: 5 }[tool]) {
      pick(null)
      update({ drawings: [...drawings, { tool, pts: nextPts, t: time }] })
      points([])
      choose('')
    } else points(nextPts)
  }
  function move(e) {
    if (!drag.current || !canvas.current.hasPointerCapture(e.pointerId)) return
    const [x, y, a, b] = drag.current
    setCenter([
      clamp(a + (x - e.clientX) / canvas.current.clientWidth / (zoom - 1)),
      clamp(b + (y - e.clientY) / canvas.current.clientHeight / (zoom - 1)),
    ])
  }
  function mark(e) {
    e.preventDefault()
    if (!name.trim()) return
    update({ extras: [...extras, { t: time, name: name.trim() }] })
    popup('')
    setName('')
  }
  const phaseIndex = report.times.findLastIndex((t) => t <= time)
  const action = (id, label, icon) => (
    <IconButton title={label} active={tool === id} onClick={() => select(id)}>
      {icon}
    </IconButton>
  )
  return (
    <div
      className={'player panel ' + (full ? 'full' : '')}
      ref={box}
      onClick={(e) => {
        if (!e.target.closest('.relative')) popup('')
      }}
    >
      <div className="sceneTabs">
        {[
          [Video, 'Video', 'video'],
          [Box, 'Atleta 3D', 'model'],
          [Ghost, 'Fantasma', 'ghost'],
        ].map(([Icon, label, id]) => (
          <button
            key={id}
            aria-pressed={mode === id || (id === 'ghost' && mode === 'split')}
            onClick={() => setMode(id)}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
        <button className="coachLaunch" aria-pressed={coaching} onClick={toggleCoach}>
          <Sparkles size={16} />
          Coach
        </button>
      </div>
      <div
        className={'stage mode-' + mode}
        ref={stage}
        style={
          !full && mode !== 'model' && mode !== 'split' && aspect < 1.6
            ? { aspectRatio: Math.max(0.82, aspect), maxHeight: '65vh' }
            : {}
        }
      >
        <div className="crop">
          <div
            className="viewport"
            style={{
              aspectRatio: aspect,
              width: mediaWidth || '100%',
              transform: 'scale(' + zoom + ')',
              transformOrigin: center.map((n) => n * 100 + '%').join(' '),
            }}
          >
            <video
              style={{ opacity: cover && !ready ? 0 : 1 }}
              onSeeked={() => setReady(true)}
              src={url}
              ref={video}
              poster={cover}
              playsInline
              muted={mute}
              preload="auto"
              onLoadedMetadata={() => seek(at)}
              onPlay={() => {
                play(true)
                choose('')
                points([])
              }}
              onPause={() => play(false)}
              onEnded={() => {
                if (repeat) {
                  seek(segment.a)
                  video.current.play().catch(() => setRepeat(false))
                  return
                }
                if (checkpointStop.current != null) {
                  seek(checkpointStop.current)
                  return
                }
                play(false)
                setTime(duration)
                next.current = duration
              }}
              onError={() => notify('Video non disponibile')}
            />
            {cover && !ready && <img className="poster" src={cover} alt="" />}
            <canvas
              ref={canvas}
              style={{ cursor: tool ? 'crosshair' : zoom > 1 ? 'grab' : 'pointer' }}
              onPointerDown={draw}
              onPointerMove={move}
              onLostPointerCapture={() => (drag.current = null)}
            />
            {mode === 'ghost' && (
              <React.Suspense fallback={<span className="noPose">Carico il modello…</span>}>
                <Scene {...{ clip, time, mode, alpha, video, playing }} />
              </React.Suspense>
            )}
          </div>
        </div>
        {(mode === 'model' || mode === 'split') && (
          <React.Suspense fallback={<span className="noPose">Carico il modello…</span>}>
            <Scene {...{ clip, time, mode, alpha, video, playing }} />
          </React.Suspense>
        )}
        <span className="videoTag">
          <span className="orangeDot" />
          {event}
          {event.endsWith(' m') && !event.includes('×') ? ' piani' : ''}
          <b />
          {level}
        </span>
        <span className="fps">{+fps.toFixed(2)} FPS</span>
        {mode === 'video' && (
          <div className="tools">
            <IconButton
              title="Mostra o nascondi posa"
              active={pose}
              onClick={() => {
                showPose(!pose)
                if (!pose && !currentPose?.length)
                  notify('Posa non rilevata in questo fotogramma')
              }}
            >
              <PersonStanding />
            </IconButton>
            <div />
            {action(
              'line',
              'Linea di riferimento',
              <Minus style={{ transform: 'rotate(-45deg)' }} />,
            )}
            {action('angle', 'Misura angolo', <AngleIcon />)}
            {action('vertical', 'Asse verticale', <Axis3d />)}
            {action('path', 'Traiettoria', <Waypoints />)}
            <div />
            <IconButton
              title="Annulla disegno"
              disabled={!drawings.length && !pts.length}
              onClick={() =>
                pts.length
                  ? points(pts.slice(0, -1))
                  : update({ drawings: drawings.slice(0, -1) })
              }
            >
              <Undo2 />
            </IconButton>
          </div>
        )}
        {tool ? (
          <span className="hint">
            {
              {
                line: 'Seleziona 2 punti',
                angle: '3 punti · vertice al centro',
                vertical: 'Posiziona l’asse',
                path: 'Traccia 5 punti',
              }[tool]
            }{' '}
            {pts.length || ''}
          </span>
        ) : (
          phaseIndex >= 0 && (
            <span className="phaseTag">
              <Flag size={14} />
              {phases[phaseIndex]}
            </span>
          )
        )}
      </div>
      {binding && (
        <div className="bindBar">
          {matches.length > 1 && (
            <select
              aria-label="Disegno da collegare"
              value={binding.i}
              onChange={(e) => pick(drawings[+e.target.value])}
            >
              {matches.map(({ drawing, i }) => (
                <option key={i} value={i}>
                  {drawing.binding ? '✓ ' : ''}
                  {drawing.tool === 'line' ? 'Linea' : 'Angolo'} {i + 1}
                </option>
              ))}
            </select>
          )}
          <button
            className="bindLine"
            onClick={() => {
              const { drawing, i, match } = binding
              const changed = {
                ...drawing,
                t: match.t,
                binding: drawing.binding ? null : match,
              }
              pick(changed)
              update({ drawings: drawings.with(i, changed) })
              seek(match.t)
              notify(
                drawing.binding
                  ? 'Ritocco rimosso'
                  : 'Posa aggiornata · ' + match.name.toLowerCase(),
              )
            }}
          >
            {binding.drawing.binding ? <Unlink size={15} /> : <Link2 size={15} />}
            {binding.drawing.binding ? 'Scollega dal 3D' : 'Applica al 3D'} ·{' '}
            {binding.match.name} · {stamp(binding.match.t)}
          </button>
        </div>
      )}
      {coaching && (
        <div className="guideBar">
          <div className="guideOptions">
            <button
              aria-pressed={guided}
              onClick={() => {
                video.current.pause()
                setRepeat(false)
                guideOn(!guided)
                checkpointStop.current = null
              }}
              title="Pausa automatica ai checkpoint"
            >
              <CirclePause size={15} />
              {guided ? 'Pause attive' : 'Pause disattivate'}
            </button>
            {mode === 'ghost' && (
              <label>
                Opacità
                <input
                  type="range"
                  min=".15"
                  max=".95"
                  step=".05"
                  value={alpha}
                  onChange={(e) => setAlpha(+e.target.value)}
                />
              </label>
            )}
            {mode === 'ghost' || mode === 'split' ? (
              <button onClick={() => setMode(mode === 'ghost' ? 'split' : 'ghost')}>
                {mode === 'ghost' ? <Columns2 size={15} /> : <Combine size={15} />}
                {mode === 'ghost' ? 'Separa' : 'Sovrapponi'}
              </button>
            ) : (
              isScene && (
                <small>
                  3D · {poseQuality(currentPose) === 2 ? 'Stima' : 'Visibilità ridotta'}
                </small>
              )
            )}
          </div>
          {guided && (
            <>
              <div className="stopRow">
                <button
                  title="Torna al primo checkpoint"
                  aria-label="Torna al primo checkpoint"
                  onClick={startGuide}
                >
                  <ListRestart size={18} />
                </button>
                <span>
                  {index + 1}/{marks.length} · {active.name}
                </span>
                <button
                  onClick={() => {
                    if (playing) video.current.pause()
                    else if (time < marks[0].t || time >= marks.at(-1).t) startGuide()
                    else toggle()
                  }}
                >
                  {playing
                    ? 'Pausa'
                    : time >= marks.at(-1).t
                      ? 'Ricomincia'
                      : time < marks[0].t
                        ? 'Inizia'
                        : 'Continua'}
                  <ArrowRight size={15} />
                </button>
              </div>
              {!playing && atMark && <p className="stopDetail">{lesson(clip, active).note}</p>}
            </>
          )}
        </div>
      )}
      <div className="controls">
        <div>
          <IconButton title="Fotogramma precedente" onClick={() => step(-1)}>
            <StepBack fill="currentColor" />
          </IconButton>
          <button
            className="play"
            aria-label={playing ? 'Pausa' : 'Riproduci'}
            onClick={toggle}
          >
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          <IconButton title="Fotogramma successivo" onClick={() => step(1)}>
            <StepForward fill="currentColor" />
          </IconButton>
        </div>
        <div className="time">
          <strong>{stamp(time)}</strong> / {stamp(duration)}
        </div>
        <div className="rightControls">
          <div className="relative">
            <button
              className="speed"
              aria-label="Velocità"
              onClick={() => popup(menu === 'speed' ? '' : 'speed')}
            >
              {rate}x<ChevronDown size={14} />
            </button>
            {menu === 'speed' && (
              <div className="fly speeds">
                {[0.25, 0.5, 1, 1.5, 2].map((n) => (
                  <button
                    key={n}
                    onClick={() => {
                      speed(n)
                      video.current.playbackRate = n
                      popup('')
                    }}
                  >
                    {n}x {n === rate && <Check size={14} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <IconButton
            title={mute ? 'Attiva audio' : 'Disattiva audio'}
            onClick={() => muteIt(!mute)}
          >
            {mute ? <VolumeX /> : <Volume2 />}
          </IconButton>
          {mode !== 'model' && (
            <IconButton
              title={zoom === 3 ? 'Ripristina zoom' : 'Zoom'}
              active={zoom > 1}
              onClick={() => {
                setZoom(zoom === 1 ? 1.5 : zoom === 1.5 ? 2 : zoom === 2 ? 3 : 1)
                if (zoom === 1)
                  setCenter(
                    currentPose?.length
                      ? currentPose[7].slice(0, 2).map((n) => clamp(3 * n - 1))
                      : [0.5, 0.5],
                  )
              }}
            >
              {zoom === 3 ? <ZoomOut /> : <ZoomIn />}
            </IconButton>
          )}
          <div className="relative">
            <IconButton
              title="Gestisci marker"
              active={menu === 'marker'}
              onClick={() => {
                video.current.pause()
                popup(menu === 'marker' ? '' : 'marker')
              }}
            >
              <Flag />
            </IconButton>
            {menu === 'marker' && (
              <div className="fly markerMenu">
                <b>Marker · {stamp(time)}</b>
                <form onSubmit={mark}>
                  <input
                    aria-label="Nome marker"
                    placeholder="Nome del marker"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={28}
                  />
                  <button className="primary">
                    <Plus size={16} />
                  </button>
                </form>
                {extras.map((ex, i) => (
                  <div key={i}>
                    <button onClick={() => seek(ex.t)}>
                      {ex.name} · {stamp(ex.t)}
                    </button>
                    <IconButton
                      title="Elimina marker"
                      onClick={() => update({ extras: extras.filter((_, k) => i !== k) })}
                    >
                      <X />
                    </IconButton>
                  </div>
                ))}
                {!clip.demo && !report.provider && (
                  <>
                    <small>Imposta l’inizio della fase qui</small>
                    {phases.map((p, i) => (
                      <button
                        key={p}
                        onClick={() => {
                          const times = report.times.with(i, time)
                          if (times.some((t, k) => k && times[k - 1] >= t))
                            return notify('Rispetta l’ordine delle fasi')
                          update({ report: analyze(data, event, level, times) })
                          popup('')
                          notify('Fasi e punteggi aggiornati')
                        }}
                      >
                        {p} · {stamp(report.times[i])}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
          <IconButton title={full ? 'Riduci' : 'Schermo intero'} onClick={() => setFull(!full)}>
            {full ? <Minimize /> : <Maximize />}
          </IconButton>
        </div>
      </div>
      <Wave {...{ data, time, times: report.times, phases, seek, extras, segment }} />
      <div className="segmentBar">
        <button title="Imposta inizio al fotogramma corrente" onClick={() => boundary(false)}>
          A · {segment ? stamp(segment.a) : 'Inizio'}
        </button>
        <button
          title="Imposta fine al fotogramma corrente"
          disabled={!segment || frameTime(time, data) <= segment.a}
          onClick={() => boundary(true)}
        >
          B · {segment?.b != null ? stamp(segment.b) : 'Fine'}
        </button>
        <button aria-pressed={repeat} disabled={segment?.b == null} onClick={toggleRepeat}>
          <Repeat size={15} /> Loop
        </button>
        {segment && (
          <IconButton
            title="Cancella intervallo"
            onClick={() => {
              setRepeat(false)
              update({ segment: null })
            }}
          >
            <X size={15} />
          </IconButton>
        )}
        {segment?.b != null && (
          <span>
            {Math.round((segment.b - segment.a) * 1000)} ms ·{' '}
            {Math.round((segment.b - segment.a) * fps)} frame
          </span>
        )}
      </div>
    </div>
  )
}
