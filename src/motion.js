import { clamp, frameTime, angle } from './analysis.js'
import { profile } from './sports.js'

export const add = (a, b) => a.map((v, i) => v + b[i])
export const sub = (a, b) => a.map((v, i) => v - b[i])
export const mul = (a, n) => a.map((v) => v * n)
const mag = (a) => Math.hypot(...a)
const unit = (a, fallback = [0, -1, 0]) => (mag(a) > 0.0001 ? mul(a, 1 / mag(a)) : fallback)
const mix = (a, b, n) => add(mul(a, 1 - n), mul(b, n))
export const mid = (a, b) => mix(a, b, 0.5)
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const UP = [0, 1, 0]
const smooth = (n) => clamp(n) ** 2 * (3 - 2 * clamp(n))
const rad = (a) => (a * Math.PI) / 180
const atLength = (origin, dir, length) => add(origin, mul(unit(dir), length))
export function checkpoints(clip) {
  const { data, report, event, extras = [] } = clip
  const names = report.phases || profile(event).phases
  const list = report.times.map((t, phase) => ({
    t: frameTime(t, data),
    name: names[phase],
    phase,
  }))
  for (const ex of extras)
    list.push({
      t: frameTime(ex.t, data),
      name: ex.name,
      phase: Math.max(
        0,
        report.times.findLastIndex((t) => t <= ex.t),
      ),
      custom: true,
    })
  return list
    .sort((a, b) => a.t - b.t)
    .reduce((out, m) => {
      if (out.at(-1)?.t === m.t) out.at(-1).name += ' · ' + m.name
      else out.push(m)
      return out
    }, [])
}
// Smooth within a shot, interpolate brief dropouts only.
export function sample(data, time) {
  const { poses, step, fps, aspect } = data
  const n = (time * fps) / step
  const k = clamp(Math.round(n), poses.length - 1)
  const p = poses[k]?.length ? poses[k] : poses[k - 1]?.length ? poses[k - 1] : poses[k + 1]
  if (!p?.length) return null
  // Symmetric time filter keeps the checkpoint aligned. Depth is less
  // reliable than image position, so it gets a wider smoothing kernel.
  const hz = fps / step
  const sigma = Math.max(0.68, 0.033 * hz)
  const radius = Math.ceil(sigma * 4)
  const result = p.map((j) => j.map(() => 0))
  const weights = p.map(() => [0, 0])
  for (let i = k - radius; i <= k + radius; i++) {
    const q = poses[i]
    if (
      !q?.length ||
      Math.abs(q[7][0] - p[7][0]) * aspect > 0.18 ||
      Math.abs(q[1][1] - p[1][1]) > 0.2
    )
      continue
    if (i !== k && !poses[i + Math.sign(k - i)]?.length && Math.abs(i - k) > 1) continue
    const dist = ((n - i) / sigma) ** 2
    const image = Math.exp(-0.5 * dist),
      world = Math.exp(-0.245 * dist)
    for (let j = 0; j < q.length; j++) {
      const confidence = 0.08 + 0.92 * q[j][2] ** 2
      weights[j][0] += image * confidence
      weights[j][1] += world * confidence
      for (let m = 0; m < q[j].length; m++)
        result[j][m] += q[j][m] * confidence * (m < 3 ? image : world)
    }
  }
  return result.map((row, j) => row.map((v, m) => v / (weights[j][m < 3 ? 0 : 1] || 1)))
}
const segments = [
  [7, 9, 11, 'Ginocchio sinistro'],
  [8, 10, 12, 'Ginocchio destro'],
  [1, 3, 5, 'Gomito sinistro'],
  [2, 4, 6, 'Gomito destro'],
  [1, 7, 9, 'Anca sinistra'],
  [2, 8, 10, 'Anca destra'],
]
export function matchDrawing(d, clip, time) {
  if (!d || !['angle', 'line'].includes(d.tool)) return
  const t = d.t ?? time,
    ar = clip.data.aspect,
    points = sample(clip.data, t)
  if (!points) return
  const candidates = []
  for (const [a, b, c, name] of segments) {
    const paths =
      d.tool === 'angle'
        ? [[a, b, c]]
        : [
            [a, b],
            [b, c],
          ]
    for (const path of paths)
      for (const indices of [path, path.slice().reverse()]) {
        const distance = Math.max(
          ...indices.map((id, i) =>
            Math.hypot((points[id][0] - d.pts[i][0]) * ar, points[id][1] - d.pts[i][1]),
          ),
        )
        candidates.push({ name, indices, distance, t })
      }
  }
  const best = candidates.sort((a, b) => a.distance - b.distance)[0]
  if (best.distance < 0.145) return best
}
export function editedPose(clip, t) {
  const p = sample(clip.data, t)
  if (!p) return null
  // Blend offsets from neighbouring keyframes. At each joint, repeated lines
  // on the same frame are one instruction, with the most recent edit winning.
  const offsets = new Map()
  for (const d of clip.drawings || []) {
    if (!d.binding) continue
    const factor = smooth(1 - Math.abs(t - d.binding.t) / 0.16)
    if (!factor) continue
    const base = sample(clip.data, d.binding.t)
    if (!base) continue
    d.binding.indices.forEach((j, i) => {
      const [x, y] = d.pts[i]
      const dx = x - base[j][0],
        dy = y - base[j][1]
      const height = Math.max(
        0.06,
        Math.hypot((base[1][0] - base[7][0]) * clip.data.aspect, base[1][1] - base[7][1]),
      )
      if (!offsets.has(j)) offsets.set(j, new Map())
      offsets.get(j).set(d.binding.t, {
        factor,
        delta: [dx, dy, 0, (dx * clip.data.aspect * 0.5) / height, (dy * 0.5) / height, 0],
      })
    })
  }
  for (const [j, edits] of offsets) {
    const values = [...edits.values()]
    const exact = values.find((e) => e.factor === 1)
    if (exact) {
      p[j] = add(p[j], exact.delta)
      continue
    }
    const weight = Math.max(
      1,
      values.reduce((sum, e) => sum + e.factor, 0),
    )
    for (const { factor, delta } of values) p[j] = add(p[j], mul(delta, factor / weight))
  }
  return p
}
export function poseQuality(p) {
  if (!p || [1, 2, 7, 8].some((i) => p[i][2] < 0.28)) return 0
  if (
    p[0].length < 6 ||
    p.filter((a) => a[2] < 0.5 || a[1] < 0 || a[1] > 1 || a[0] < 0 || a[0] > 1).length >= 2
  )
    return 1
  return 2
}
// Build a common, fixed-length anatomical rig from the detected joint directions.
// x right, y up, z towards camera. Avatar height is illustrative (metres).
function skeleton(p, aspect) {
  const image = p.map(([x, y]) => [x * aspect, -y, 0])
  const root = mid(image[7], image[8])
  const scale = 0.53 / Math.max(0.05, mag(sub(mid(image[1], image[2]), root)))
  const raw = p.map((q, i) =>
    q.length >= 6 ? [q[3], -q[4], -q[5]] : mul(sub(image[i], root), scale),
  )
  const hips = mid(raw[7], raw[8]),
    shoulder = mid(raw[1], raw[2])
  const up = unit(sub(shoulder, hips), UP)
  const axis = unit(sub(raw[1], raw[2]), [1, 0, 0])
  const fwd = unit(cross(axis, up), [0, 0, 1])
  const lateral = unit(cross(up, fwd), [1, 0, 0])
  const waist = unit(sub(raw[7], raw[8]), lateral)
  const center = mul(up, 0.525)
  const out = [atLength(center, sub(raw[0], shoulder), 0.265)]
  for (let s = 0; s < 2; s++) {
    const sign = s ? -1 : 1
    out[7 + s] = mul(waist, 0.1 * sign)
    out[1 + s] = add(center, mul(lateral, 0.186 * sign))
    for (const [a, b, len] of [
      [1, 3, 0.299],
      [3, 5, 0.25],
      [7, 9, 0.431],
      [9, 11, 0.426],
      [11, 13, 0.192],
    ]) {
      out[b + s] = atLength(out[a + s], sub(raw[b + s], raw[a + s]), len)
    }
  }
  return out
}
function facing(p) {
  const axis = sub(p[1], p[2])
  const chest = mid(p[1], p[2])
  const f = cross(axis, chest)
  return unit([f[0], 0, f[2]], [0, 0, 1])
}
function rotateUpper(body, goal, weight) {
  const chest = mid(body[1], body[2])
  const delta = sub(atLength([0, 0, 0], mix(chest, mul(unit(goal), 0.525), weight), 0.525), chest)
  for (let i = 0; i < 7; i++) body[i] = add(body[i], delta)
}
function reference(body, clip, t) {
  const { type } = profile(clip.event)
  const q = body.map((p) => p.slice()),
    dir = facing(q)
  const [, drive, flight, end] = clip.report.times
  const running = type === 'sprint' || type === 'distance' || type === 'relay'
  const rise = smooth((t - drive) / Math.max(0.06, flight - drive))
  const land = smooth((t - flight) / Math.max(0.06, end - flight))
  const blade = (a) => add(mul(UP, -Math.cos(rad(a))), mul(dir, Math.sin(rad(a))))
  const leadWeight = smooth(
    0.5 + body[9].reduce((v, n, i) => v + (n - body[10][i]) * dir[i], 0) * 2.8,
  )
  function bone(s, a, b, length, goal, weight) {
    const current = sub(body[b + s], body[a + s])
    q[b + s] = atLength(q[a + s], mix(unit(current), unit(goal), weight), length)
  }
  if (running) {
    const incline = smooth(
      (t - clip.report.times[0]) / Math.max(0.06, flight - clip.report.times[0]),
    )
    const lean = type === 'sprint' ? (clip.event === '60 m' ? 39 : 34) * (1 - incline) + 7 : 8
    rotateUpper(q, blade(180 - lean), 0.42)
    for (let s = 0; s < 2; s++) {
      const contact = clamp((-body[11 + s][1] - 0.42) * 2.6)
      const cond = clamp((body[9 + s][1] + 0.36) * 3)
      bone(s, 7, 9, 0.431, blade(78), cond * 0.23)
      bone(s, 9, 11, 0.426, blade(-9), contact * 0.44)
      bone(s, 11, 13, 0.192, blade(70), 0.42)
      const swing = s ? leadWeight : 1 - leadWeight
      bone(s, 1, 3, 0.299, blade(-36 + 68 * swing), 0.2)
      bone(s, 3, 5, 0.25, blade(54 + 68 * swing), 0.28)
    }
  } else if (type === 'throw') {
    rotateUpper(q, UP, 0.18 + 0.48 * land)
    const arm = smooth(0.5 + (body[5][1] - body[6][1]) * 3)
    const lift = clip.event === 'Getto del peso' ? 39 : clip.event.includes('giavellotto') ? 33 : 37
    for (let s = 0; s < 2; s++) {
      const amount = (s ? 1 - arm : arm) * rise * (1 - land) * 0.7
      bone(s, 1, 3, 0.299, blade(90 + lift), amount)
      bone(s, 3, 5, 0.25, blade(90 + lift), amount)
      bone(s, 9, 11, 0.426, blade(0), 0.24)
    }
  } else {
    const approach = smooth((t - drive + 0.12) / 0.12)
    const recovery = 1 - smooth((t - end) / 0.25)
    const w = approach * recovery
    const hurdle = type === 'steeple' || type === 'hurdle'
    const high = clip.event === 'Salto in alto'
    const pole = clip.event.includes('asta')
    const long = clip.event === 'Salto in lungo'
    const trip = clip.event === 'Salto triplo'
    const lift = rise * (1 - land)
    const nearEnd = long ? smooth((t - flight + 0.05) / Math.max(0.1, end - flight)) : 0
    const lean = high ? -19 * lift : pole ? -32 * lift : hurdle ? 24 * lift : 8 + 22 * land
    rotateUpper(q, blade(180 - lean), 0.2 + 0.49 * w)
    // Keep the free leg consistent as knees pass each other in flight.
    const takeoff = editedPose(clip, drive)
    const front = takeoff && poseQuality(takeoff) ? skeleton(takeoff, clip.data.aspect) : body
    const d = facing(front)
    const first =
      takeoff && Math.abs(takeoff[11][1] - takeoff[12][1]) > 0.015
        ? takeoff[11][1] < takeoff[12][1]
          ? 0
          : 1
        : front[9].reduce((value, v, i) => value + (v - front[10][i]) * d[i], 0) > 0
          ? 0
          : 1
    const lead = trip && t > flight ? 1 - first : first
    for (let s = 0; s < 2; s++) {
      const free = s === lead
      const thigh = pole
        ? 55 + 93 * lift
        : high
          ? 48 + 9 * lift
          : free
            ? 84
            : long
              ? 76 * rise
              : hurdle
                ? -24
                : 6
      const shin = pole
        ? -15 + 147 * lift
        : high
          ? -54
          : free
            ? hurdle
              ? 75 * lift
              : 44 * nearEnd - 8
            : long
              ? -26 * lift + 42 * nearEnd
              : hurdle
                ? -90
                : -15
      const weight = 0.69 * w * (trip ? smooth(Math.abs(t - flight) / 0.11) : 1)
      bone(s, 7, 9, 0.431, blade(thigh), weight)
      bone(s, 9, 11, 0.426, blade(shin), weight)
      bone(s, 11, 13, 0.192, blade(72 + 30 * nearEnd), 0.55 * w)
      const arm = pole
        ? 170
        : high
          ? 144
          : long
            ? (free ? -28 + 86 * rise : 58) - 74 * land
            : free
              ? -38
              : 48
      bone(s, 1, 3, 0.299, blade(arm), 0.45 * w)
      bone(s, 3, 5, 0.25, blade(arm + (pole ? 5 : 68)), 0.47 * w)
    }
  }
  return q
}
export function motion(clip, time) {
  const p = editedPose(clip, time)
  if (!poseQuality(p)) return null
  const { aspect } = clip.data
  const self = skeleton(p, aspect)
  const ghost = reference(self, clip, time)
  const chest = mid(self[1], self[2])
  const hip = mid(p[7], p[8]),
    top = mid(p[1], p[2])
  const scale = clamp(
    Math.hypot((top[0] - hip[0]) * aspect, top[1] - hip[1]) /
      Math.max(0.24, Math.hypot(chest[0], chest[1])),
    1.15,
  )
  const overlay = ghost.map((q, i) => [
    (p[i][0] - 0.5) * aspect + (q[0] - self[i][0]) * scale,
    0.5 - p[i][1] + (q[1] - self[i][1]) * scale,
    q[2] * scale,
  ])
  const [, a, b, c] = clip.report.times
  const { type } = profile(clip.event)
  const jump = ['jump', 'steeple', 'hurdle'].includes(type)
  const fly = jump && clip.event !== 'Salto triplo' && time > a && time < c && c - a <= 1.4
  const flight = fly ? clamp((time - a) / (c - a)) : 0
  const lift = 4 * flight * (1 - flight) * Math.min(0.52, (9.81 * (c - a) ** 2) / 8)
  function ground(body) {
    const h =
      Math.log(body.slice(11).reduce((sum, q) => sum + Math.exp(-32 * q[1]), 0)) / 32 + 0.052
    // During flight keep the pelvis on a parabola, independent of leg tuck.
    const blend = smooth(Math.min(flight, 1 - flight) * 6)
    const elevation = fly ? h + Math.max(0, 0.87 + lift - h) * blend : h
    return body.map((q) => add(q, [0, elevation, 0]))
  }
  return { self: ground(self), ghost: ground(ghost), overlay, scale, quality: poseQuality(p) }
}
export function kneeAt(p, aspect) {
  if (!p) return null
  const sides = [0, 1].filter((s) => [7, 9, 11].every((k) => p[k + s][2] > 0.5))
  if (!sides.length) return null
  const s = sides.sort((a, b) => p[11 + b][1] - p[11 + a][1])[0]
  return { side: s ? 'destro' : 'sinistro', angle: angle(p[7 + s], p[9 + s], p[11 + s], aspect) }
}

// Compare like with like on the two reconstructed bodies. The projected 2D
// angle drawn on the source frame belongs to a different coordinate system.
export function compareAt(clip, mark) {
  const p = editedPose(clip, mark.t)
  if (!poseQuality(p) || p[0].length < 6) return null
  const poses = motion(clip, mark.t)
  const type = profile(clip.event).type
  const angle3 = (a, b) => {
    const cos = unit(a).reduce((sum, n, i) => sum + n * unit(b)[i], 0)
    return Math.round((Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI)
  }
  const torso = (q) => angle3(sub(mid(q[1], q[2]), mid(q[7], q[8])), UP)
  const arm = type === 'throw' || type === 'relay'
  const joints = arm ? [1, 3, 5] : [7, 9, 11]
  const visible = [0, 1].filter((s) =>
    joints.every(
      (i) =>
        p[i + s][2] > 0.5 &&
        p[i + s][0] >= 0 &&
        p[i + s][0] <= 1 &&
        p[i + s][1] >= 0 &&
        p[i + s][1] <= 1,
    ),
  )
  const side = visible.sort((a, b) =>
    arm ? p[5 + a][1] - p[5 + b][1] : p[11 + b][1] - p[11 + a][1],
  )[0]
  const limb = (q) => {
    const [a, b, c] = joints.map((i) => q[i + side])
    return angle3(sub(a, b), sub(c, b))
  }
  const useTrunk = side == null || mark.phase === 0 || (mark.phase === 3 && !arm)
  const label = useTrunk
    ? 'Busto dalla verticale'
    : (arm ? 'Gomito ' : 'Ginocchio ') + (side ? 'destro' : 'sinistro')
  const get = useTrunk ? torso : limb
  return { label, athlete: get(poses.self), ghost: get(poses.ghost) }
}
