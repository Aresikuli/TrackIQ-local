import { profile } from './sports.js'
export function angle(a, b, c, ratio = 1) {
  const dir = (p) => Math.atan2(p[1] - b[1], (p[0] - b[0]) * ratio)
  const d = (Math.abs(dir(a) - dir(c)) * 180) / Math.PI
  return Math.round(Math.min(d, 360 - d))
}
export const clamp = (n, max = 1) => Math.min(max, Math.max(0, n))
export const frameTime = (t, d) =>
  clamp(Math.round(t * d.fps), Math.round(d.duration * d.fps) - 1) / d.fps
export const stamp = (sec, precise = true) => {
  const n = Math.round(sec * (precise ? 100 : 1)),
    two = (x) => String(x).padStart(2, '0')
  const s = precise ? Math.floor(n / 100) : n
  return two(Math.floor(s / 60)) + ':' + two(s % 60) + (precise ? '.' + two(n % 100) : '')
}
const mean = (a) => a.reduce((s, n) => s + n, 0) / a.length
const range = (a) => Math.max(...a) - Math.min(...a)
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
const tilt = (a, b, ar) =>
  Math.round((Math.atan2(Math.abs(a[0] - b[0]) * ar, Math.abs(a[1] - b[1])) * 180) / Math.PI)
const usable = (...p) =>
  p.every((x) => x && x[2] > 0.5 && x[0] > 0 && x[0] < 1 && x[1] > 0 && x[1] < 1)
const intervals = (a) => a.slice(1).map((v, i) => v - a[i])
const cv = (a) => Math.sqrt(mean(a.map((n) => (n - mean(a)) ** 2))) / mean(a)
const labels = {
  extension: 'Estensione del ginocchio',
  hip: 'Richiamo della coscia',
  reach: 'Posizione del piede',
  lean: 'Inclinazione del busto',
  arm: 'Estensione del gomito',
  rhythm: 'Regolarità dei picchi',
}
// Work in seconds around a local high point, independent of how much
// footage was recorded before and after the jump. All boundaries are editable.
export function jumpWindow(samples, duration, isHurdle) {
  const radius = isHurdle ? 0.3 : 0.48
  const gap = isHurdle ? 0.1 : 0.15
  const candidates = samples.filter((s) => s.time > gap && s.time < duration - gap)
  let best
  for (const apex of candidates) {
    const near = samples.filter(
      (s) =>
        Math.abs(s.time - apex.time) <= radius &&
        Math.abs(s.height - apex.height) < 2.5 * apex.torso &&
        s.torso / apex.torso > 0.45 &&
        s.torso / apex.torso < 2.1,
    )
    const before = near.filter((s) => s.time <= apex.time - gap)
    const after = near.filter((s) => s.time >= apex.time + gap)
    if (!before.length || !after.length) continue
    // Require a descent on both sides. A steadily approaching runner should
    // not produce an apex from perspective change alone.
    const bottom = (arr) => Math.max(...arr.map((s) => s.height))
    const rise = Math.min(bottom(before), bottom(after)) - apex.height
    const merit = rise / apex.torso
    if (merit < (isHurdle ? 0.18 : 0.28) || merit <= (best?.merit || 0)) continue
    const contact = (s) => s.height >= apex.height + 0.86 * rise
    const departure = before.findLast(contact)
    const landing = after.find(contact)
    if (!departure || !landing || departure.time <= 0 || landing.time >= duration) continue
    best = {
      merit,
      times: [
        samples[0].time < departure.time ? samples[0].time : 0,
        departure.time,
        apex.time,
        landing.time,
      ],
    }
  }
  return best?.times
}

export function analyze(d, event, level, markers) {
  const pr = profile(event),
    ar = d.aspect
  const dt = d.step / d.fps
  const samples = d.poses
    .map((p, i) => {
      if (!usable(p[1], p[2], p[7], p[8])) return null
      const shoulder = mid(p[1], p[2]),
        hip = mid(p[7], p[8]),
        trunk = Math.hypot((shoulder[0] - hip[0]) * ar, shoulder[1] - hip[1])
      if (trunk < 0.045) return null
      const row = {
        x: hip[0],
        time: i * dt,
        lean: tilt(shoulder, hip, ar),
        height: hip[1],
        feet: [],
        torso: trunk,
      }
      for (const s of [0, 1]) {
        const [a, b, c, h, k, f, toe] = [1, 3, 5, 7, 9, 11, 13].map((x) => p[x + s])
        if (usable(a, b, c)) {
          row.arm = Math.max(row.arm || 0, angle(a, b, c, ar))
          row['elbow' + s] = angle(a, b, c, ar)
          row['forearm' + s] = 90 - tilt(b, c, ar)
          row.wrist = Math.min(row.wrist ?? 1, c[1])
        }
        if (!usable(h, k, f)) continue
        row.hip = Math.max(row.hip || 0, tilt(h, k, ar))
        row.extension = Math.max(row.extension || 0, angle(h, k, f, ar))
        row.feet[s] = f[1]
        row['leg' + s] = 90 - tilt(h, f, ar)
        row['knee' + s] = angle(h, k, f, ar)
        if (f[1] >= Math.max(...row.feet.filter(Number.isFinite))) {
          row.reach = Math.round(((Math.abs(f[0] - h[0]) * ar) / trunk) * 100)
          row.foot = usable(toe) ? angle(k, f, toe, ar) : null
        }
      }
      return row
    })
    .filter(Boolean)
  const find = (arr, fn) => arr.reduce((a, b) => (!a || fn(b) > fn(a) ? b : a), null)
  const minT = samples[0]?.time || 0,
    end = samples.at(-1)?.time || d.duration
  const span = end - minT > d.duration * 0.4 ? end - minT : d.duration
  const start = span === d.duration ? 0 : minT
  let ratios = [0, 0.23, 0.5, 0.82]
  if (['jump', 'throw', 'hurdle', 'steeple'].includes(pr.type)) {
    const key = pr.type === 'throw' ? 'wrist' : 'height'
    const peak = find(
      samples.filter(
        (s) => s[key] != null && s.time > d.duration * 0.28 && s.time < d.duration * 0.9,
      ),
      (s) => -s[key],
    )
    const part = (peak?.time ?? d.duration * 0.65) / d.duration
    ratios = [0, part * 0.73, part, part + (1 - part) * 0.47]
  } else ratios = ratios.map((t) => (start + t * span) / d.duration)
  const localJump =
    !markers && (event === 'Salto in lungo' || pr.type === 'hurdle' || pr.type === 'steeple')
      ? jumpWindow(samples, d.duration, pr.type !== 'jump')
      : null
  const times =
    markers || (localJump || ratios.map((t) => d.duration * t)).map((t) => frameTime(t, d))
  const metrics = [],
    review = []
  const add = (name, value) => metrics.push([name, value])
  add('Pose riconosciute', Math.round((samples.length / d.poses.length) * 100) + '%')
  add('Picchi audio', d.wave.length ? d.peaks.length : 'Audio assente')
  const gaps = intervals(d.peaks)
  if (gaps.length > 1) {
    add('Intervallo medio', Math.round(mean(gaps) * 1000) + ' ms')
    add('Frequenza acustica', Math.round(60 / mean(gaps)) + ' /min')
    add('Variabilità intervalli', Math.round(cv(gaps) * 100) + '%')
  }
  if (samples.length > 2) {
    const lean = samples.map((s) => s.lean)
    add('Busto dalla verticale', Math.round(mean(lean)) + '°')
    add('Variazione in chiusura', Math.round(mean(lean.slice(-3)) - mean(lean.slice(0, 3))) + '°')
    const knees = [0, 1].map((side) => samples.map((s) => s['knee' + side]).filter(Number.isFinite))
    if (knees.every((a) => a.length > 2))
      add('Escursione ginocchia S / D', knees.map(range).join('° / ') + '°')
    const foot = samples.map((s) => s.foot).filter(Number.isFinite)
    if (foot.length) add('Angolo caviglia medio', Math.round(mean(foot)) + '°')
    // Contact intervals require consecutive samples near the local lowest ankle position.
    const contacts = [],
      landings = []
    for (const side of [0, 1]) {
      const heights = samples
        .map((s) => s.feet[side])
        .filter(Number.isFinite)
        .sort((a, b) => a - b)
      const ground = heights[Math.floor(heights.length * 0.9)]
      let t = null,
        prev
      for (const s of samples) {
        if (prev != null && s.time - prev > dt * 1.1) t = null
        if (s.feet[side] >= ground - 0.12 * s.torso) t ??= s.time
        else if (t != null) {
          const len = s.time - t
          if (len >= 0.065 && len <= 0.36 && len >= dt * 1.8) {
            contacts.push(len)
            landings.push(t)
          }
          t = null
        }
        prev = s.time
      }
    }
    if (contacts.length >= 2 && dt <= 0.07)
      add(
        'Contatto stimato (GCT)',
        Math.round(mean(contacts) * 1000) + ' ± ' + Math.round(dt * 1000) + ' ms',
      )

    const strikes = landings.sort((a, b) => a - b)
    const matching = strikes.filter((t) =>
      d.peaks.some((b) => Math.abs(t - b) < Math.max(0.075, dt)),
    )
    if (matching.length >= 3 && intervals(matching).every((n) => n >= 0.14 && n < 0.65)) {
      add('Cadenza audio e video', Math.round(60 / mean(intervals(matching))) + ' passi/min')
      add('Appoggi coincidenti', matching.length)
    }
    const peakTimes = d.peaks.filter((t) => t >= times[0] && t <= times[1])
    const inFlight = samples.filter((s) => s.time >= times[1] && s.time < times[3])
    const toMS = (a, b) => Math.round((b - a) * 1000) + ' ms'
    const first = inFlight[0]
    const limb = (s, key) => [s[key + 0], s[key + 1]].filter(Number.isFinite)
    switch (pr.type) {
      case 'sprint': {
        const elbows = [0, 1].map((side) =>
          samples.map((s) => s['elbow' + side]).filter(Number.isFinite),
        )
        if (elbows.every((a) => a.length >= 4))
          add('Escursione gomiti S / D', elbows.map(range).join('° / ') + '°')
        const push = find(
          samples.filter((s) => s.time >= times[0] && s.time <= times[1] && s.extension),
          (s) => s.extension,
        )
        if (push)
          add('Asse gamba in spinta', push['leg' + (push.knee0 === push.extension ? 0 : 1)] + '°')
        const launch = samples.filter((s) => s.time >= times[2] && s.hip != null)
        if (launch.length)
          add('Coscia dalla verticale · max', Math.max(...launch.map((s) => s.hip)) + '°')
        break
      }
      case 'distance': {
        const ratio = samples.map((s) => s.height / s.torso)
        if (ratio.length > 4) add('Variabilità altezza relativa', Math.round(cv(ratio) * 100) + '%')
        break
      }
      case 'hurdle':
      case 'steeple': {
        add('Picchi prima dell’attacco', peakTimes.length)
        add('Attacco → uscita', toMS(times[1], times[3]))
        const peak = find(
          inFlight.filter((s) => limb(s, 'knee').length === 2),
          (s) => -s.height,
        )
        if (peak) add('Ginocchia S / D in quota', limb(peak, 'knee').join('° / ') + '°')
        break
      }
      case 'relay':
        add('Comando → cambio', toMS(times[1], times[2]))
        add('Cambio → uscita', toMS(times[2], times[3]))
        break
      case 'jump': {
        if (peakTimes.length >= 2)
          add(
            'Ultimi intervalli di rincorsa',
            intervals(peakTimes.slice(-5))
              .map((n) => n.toFixed(2))
              .join(' · ') + ' s',
          )
        if (event === 'Salto triplo') {
          add('Hop → step', toMS(times[1], times[2]))
          add('Step → jump', toMS(times[2], times[3]))
        } else {
          add(pr.phases[1] + ' → atterraggio', toMS(times[1], times[3]))
          const after = inFlight.find((s) => s.time - times[1] >= 0.09)
          if (after && first && first.height > after.height && Math.abs(after.x - first.x) > 0.01) {
            add(
              'Direzione iniziale del bacino',
              90 - tilt([first.x, first.height], [after.x, after.height], ar) + '°',
            )
          }
        }
        break
      }
      case 'throw': {
        add('Preparazione → rilascio', toMS(times[1], times[2]))
        if (peakTimes.length > 1)
          add(
            'Ritmo dei piedi · picchi',
            intervals(peakTimes.slice(-5))
              .map((n) => n.toFixed(2))
              .join(' · ') + ' s',
          )
        const release = find(
          inFlight.filter((s) => limb(s, 'forearm').length),
          (s) => -Math.abs(s.time - times[2]),
        )
        if (release)
          add('Avambracci rispetto al suolo', limb(release, 'forearm').join('° / ') + '°')
        break
      }
    }
  }
  const scores = pr.keys.map((key, i) => {
    const inPhase = (t) => t >= times[i] && t < (times[i + 1] ?? d.duration)
    const arr = samples.filter((s) => inPhase(s.time) && Number.isFinite(s[key]))
    let t, penalty, reading
    if (key === 'rhythm') {
      const peaks = d.peaks.filter(inPhase)
      if (peaks.length < 3 || !samples.length) return null
      const g = intervals(peaks)
      penalty = cv(g) * 100
      t = peaks[1 + g.indexOf(find(g, (n) => Math.abs(n - mean(g))))]
      reading = Math.round(penalty) + '% di variabilità'
    } else {
      if (arr.length < 2) return null
      const typical =
        key === 'reach' ? arr.filter((s) => s.feet.some((h) => h > s.height + 1.25 * s.torso)) : arr
      if (!typical.length) return null
      const s = find(typical, (x) => x[key])
      t = s.time
      reading = s[key] + (key === 'reach' ? '% della lunghezza del busto' : '°')
      penalty = {
        lean: Math.max(0, s.lean - 12) * 1.4,
        reach: Math.max(0, s.reach - 30) * 0.66,
        extension: Math.max(0, 170 - s.extension),
        hip: Math.max(0, 70 - s.hip),
        arm: Math.max(0, 165 - s.arm),
      }[key]
    }
    const score = 100 - Math.round(clamp(penalty, 90))
    add(pr.phases[i] + ' · ' + labels[key].toLowerCase(), reading)
    if (score < 95)
      review.push({
        i,
        score,
        fix: [frameTime(t, d), pr.phases[i], labels[key] + ' (' + reading + '). ' + pr.tips[i]],
      })
    return score
  })
  review.sort((a, b) => a.score - b.score)
  return {
    times,
    scores,
    metrics,
    fixes: review.slice(0, 3).map((r) => r.fix),
    drills: [...new Set([...review.map((r) => Math.min(r.i, 2)), 0, 1, 2])].map(
      (i) => pr.drills[i],
    ),
    focus: pr.focus,
  }
}
export const overall = (r) => {
  const a = r.scores.filter(Number.isFinite)
  return a.length ? Math.round(mean(a)) : null
}

// A reference and a measured segment must be in the same plane of a static shot.
export function manualMetrics(clip) {
  const out = []
  const { extras = [], drawings = [], reference, data } = clip
  const ordered = extras.slice().sort((a, b) => a.t - b.t)
  for (let i = 1; i < ordered.length; i++) {
    const a = ordered[i - 1],
      b = ordered[i]
    out.push([a.name + ' → ' + b.name, Math.round((b.t - a.t) * 1000) + ' ms'])
  }
  const lines = drawings.filter((d) => d.tool === 'line')
  const length = ({ pts: [a, b] }) => Math.hypot((b[0] - a[0]) * data.aspect, b[1] - a[1])
  lines.forEach((line, i) => {
    const [a, b] = line.pts
    out.push(['Linea ' + (i + 1) + ' · orizzontale', 90 - tilt(a, b, data.aspect) + '°'])
    if (i && reference > 0 && length(lines[0]) > 0)
      out.push([
        'Lunghezza ' + (i + 1),
        ((length(line) / length(lines[0])) * reference).toFixed(2) + ' m',
      ])
  })
  drawings
    .filter((d) => d.tool === 'angle')
    .forEach((d, i) => out.push(['Angolo ' + (i + 1), angle(...d.pts, data.aspect) + '°']))
  return out
}
