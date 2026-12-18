import {
  Vector3,
  Group,
  Mesh,
  Scene,
  DirectionalLight,
  HemisphereLight,
  OrthographicCamera,
  WebGLRenderer,
  MeshStandardMaterial,
  SphereGeometry,
  LatheGeometry,
  Vector2,
  Matrix4,
  SRGBColorSpace,
} from 'three'
import { mid, sub } from './motion.js'
const vector = (p) => new Vector3(...p)
const up = new Vector3(0, 1, 0)
const materials = new Map()
function mannequin(ghost) {
  const root = new Group()
  const colors = ghost
    ? {
        skin: 0x73f8e6,
        kit: 0x20cfc4,
        shorts: 0x088b92,
        shoe: 0xc2fff3,
        face: 0x40b8b2,
        trim: 0xc1ffed,
      }
    : {
        skin: 0xe6bc9d,
        kit: 0xff5418,
        shorts: 0x293345,
        shoe: 0xffefe3,
        face: 0x272531,
        trim: 0xffffff,
      }
  function part(geometry, material, parent = root) {
    const color = colors[material]
    if (!materials.has(color))
      materials.set(
        color,
        new MeshStandardMaterial({ color, roughness: 0.65, metalness: ghost ? 0.14 : 0.03 }),
      )
    const mesh = new Mesh(geometry, materials.get(color))
    parent.add(mesh)
    return mesh
  }
  function oval(parent, mat, r, pos = [0, 0, 0]) {
    const mesh = part(new SphereGeometry(1, 20, 14), mat, parent)
    mesh.position.set(...pos)
    mesh.scale.set(...r)
    return mesh
  }
  function surface(parent, mat, profile, depth = 1) {
    const mesh = part(
      new LatheGeometry(
        profile.map(([y, r]) => new Vector2(r, y)),
        24,
      ),
      mat,
      parent,
    )
    mesh.scale.z = depth
    return mesh
  }
  const bust = new Group()
  root.add(bust)
  surface(
    bust,
    'kit',
    [
      [-0.04, 0],
      [-0.03, 0.143],
      [0.08, 0.145],
      [0.17, 0.128],
      [0.25, 0.148],
      [0.36, 0.184],
      [0.425, 0.196],
      [0.49, 0.18],
      [0.525, 0.144],
      [0.562, 0.076],
      [0.562, 0],
    ],
    0.662,
  )
  surface(
    bust,
    'shorts',
    [
      [-0.105, 0],
      [-0.087, 0.119],
      [-0.034, 0.16],
      [0.09, 0.149],
      [0.093, 0],
    ],
    0.73,
  )
  surface(
    bust,
    'trim',
    [
      [0.1, 0.145],
      [0.111, 0.144],
    ],
    0.68,
  )
  surface(
    bust,
    'trim',
    [
      [0.503, 0.169],
      [0.518, 0.155],
    ],
    0.672,
  )
  oval(bust, 'kit', [0.066, 0.085, 0.071], [0.146, 0.476, 0])
  oval(bust, 'kit', [0.066, 0.085, 0.071], [-0.146, 0.476, 0])
  // Collar, side panels and a two-tone racing singlet.
  surface(
    bust,
    'shorts',
    [
      [0.535, 0.125],
      [0.551, 0.099],
      [0.565, 0.074],
    ],
    0.69,
  )
  for (const sign of [-1, 1]) {
    const panel = oval(bust, 'shorts', [0.024, 0.177, 0.054], [sign * 0.154, 0.319, 0])
    panel.rotation.z = -sign * 0.19
    oval(bust, 'trim', [0.011, 0.023, 0.009], [sign * 0.091, 0.423, 0.111])
  }
  const head = new Group()
  root.add(head)
  oval(head, 'skin', [0.091, 0.119, 0.104])
  oval(head, 'skin', [0.075, 0.078, 0.079], [0, -0.045, 0.032])
  oval(head, 'skin', [0.021, 0.031, 0.023], [0, -0.018, 0.097])
  oval(head, 'face', [0.096, 0.088, 0.109], [0, 0.043, -0.014])
  oval(head, 'face', [0.091, 0.095, 0.073], [0, 0.004, -0.046])
  for (const sign of [-1, 1]) oval(head, 'skin', [0.014, 0.028, 0.017], [sign * 0.089, -0.012, 0])
  for (const sign of [-1, 1]) {
    oval(head, 'face', [0.014, 0.004, 0.004], [sign * 0.034, -0.012, 0.094])
    oval(head, 'skin', [0.019, 0.008, 0.01], [sign * 0.032, -0.025, 0.092])
  }
  const links = []
  function segment(a, b, mat, section, depth = 1) {
    const limb = new Group()
    root.add(limb)
    surface(limb, mat, section, depth)
    links.push({ a, b, limb })
    return limb
  }
  segment(15, 16, 'skin', [
    [0, 0],
    [0.01, 0.066],
    [0.48, 0.055],
    [1, 0.055],
    [1, 0],
  ])
  for (let side = 0; side < 2; side++) {
    const upper = segment(1 + side, 3 + side, 'skin', [
      [-0.15, 0],
      [-0.12, 0.044],
      [0.025, 0.066],
      [0.2, 0.063],
      [0.42, 0.053],
      [0.61, 0.057],
      [0.85, 0.042],
      [1, 0.039],
      [1.08, 0.025],
      [1.12, 0],
    ])
    surface(upper, 'kit', [
      [-0.19, 0],
      [-0.14, 0.046],
      [-0.04, 0.068],
      [0.14, 0.07],
      [0.23, 0.064],
    ])
    surface(upper, 'trim', [
      [0.21, 0.066],
      [0.24, 0.065],
    ])
    const fore = segment(3 + side, 5 + side, 'skin', [
      [-0.11, 0],
      [-0.06, 0.029],
      [0.03, 0.042],
      [0.24, 0.047],
      [0.49, 0.039],
      [0.87, 0.027],
      [1, 0.028],
      [1.07, 0],
    ])
    oval(fore, 'skin', [0.037, 0.205, 0.029], [0, 1.14, 0])
    oval(fore, 'skin', [0.031, 0.15, 0.025], [0, 1.32, 0.006])
    oval(fore, 'skin', [0.014, 0.13, 0.014], [0.029, 1.12, 0.01])
    oval(fore, 'skin', [0.041, 0.15, 0.04], [0, 0.008, 0])
    surface(fore, 'shorts', [
      [0.835, 0.031],
      [0.91, 0.03],
    ])
    const thigh = segment(
      7 + side,
      9 + side,
      'skin',
      [
        [-0.15, 0],
        [-0.04, 0.087],
        [0.32, 0.095],
        [0.62, 0.078],
        [0.85, 0.057],
        [0.995, 0.051],
        [1.085, 0.033],
        [1.12, 0],
      ],
      1.065,
    )
    surface(
      thigh,
      'shorts',
      [
        [-0.18, 0],
        [-0.11, 0.07],
        [0.01, 0.097],
        [0.24, 0.101],
        [0.485, 0.094],
      ],
      1.065,
    )
    surface(
      thigh,
      'kit',
      [
        [0.425, 0.098],
        [0.47, 0.096],
      ],
      1.065,
    )
    const shin = segment(
      9 + side,
      11 + side,
      'skin',
      [
        [-0.09, 0],
        [-0.03, 0.046],
        [0.055, 0.052],
        [0.24, 0.064],
        [0.36, 0.06],
        [0.57, 0.046],
        [0.82, 0.031],
        [1, 0.036],
        [1.08, 0],
      ],
      1.075,
    )
    oval(shin, 'skin', [0.053, 0.125, 0.055], [0, 0, 0])
    surface(shin, 'trim', [
      [0.71, 0.04],
      [0.75, 0.039],
    ])
    surface(shin, 'shoe', [
      [0.76, 0.038],
      [0.92, 0.037],
      [1.02, 0.04],
    ])
    const foot = segment(
      11 + side,
      13 + side,
      'shoe',
      [
        [-0.26, 0],
        [-0.18, 0.047],
        [0, 0.057],
        [0.55, 0.043],
        [0.93, 0.048],
        [1.105, 0.039],
        [1.17, 0],
      ],
      0.85,
    )
    oval(foot, 'shorts', [0.052, 0.73, 0.021], [0, 0.443, -0.034])
    oval(foot, 'shoe', [0.055, 0.33, 0.041], [0, 0.81, 0.004])
    for (const y of [0.42, 0.52, 0.62]) oval(foot, 'trim', [0.039, 0.021, 0.009], [0, y, 0.034])
    surface(
      foot,
      'kit',
      [
        [0.21, 0.056],
        [0.32, 0.054],
        [0.39, 0.05],
      ],
      0.91,
    )
  }
  function update(data) {
    const p = data.map(vector)
    const center = vector(mid(data[1], data[2])),
      hip = vector(mid(data[7], data[8]))
    const y = center.clone().sub(hip).normalize()
    const z = new Vector3().crossVectors(p[1].clone().sub(p[2]), y).normalize()
    const x = new Vector3().crossVectors(y, z).normalize()
    bust.position.copy(hip)
    bust.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, y, z))
    const neck = center.clone().addScaledVector(y, 0.016)
    const skull = center
      .clone()
      .lerp(p[0], 0.72)
      .addScaledVector(y, 0.024)
      .addScaledVector(z, -0.034)
    head.position.copy(skull)
    head.quaternion.copy(bust.quaternion)
    p.push(neck, skull)
    for (const { a, b, limb } of links) {
      const dir = p[b].clone().sub(p[a])
      limb.position.copy(p[a])
      limb.scale.y = Math.max(0.001, dir.length())
      limb.quaternion.setFromUnitVectors(up, dir.normalize())
      if (a === 11 || a === 12) {
        // Keep the sole oriented relative to the shin even when the foot turns.
        const normal = p[a - 2].clone().sub(p[a]).normalize()
        const side = new Vector3().crossVectors(dir, normal)
        if (side.lengthSq() > 0.001) {
          side.normalize()
          limb.quaternion.setFromRotationMatrix(
            new Matrix4().makeBasis(side, dir, new Vector3().crossVectors(side, dir)),
          )
        }
      }
    }
  }
  return { root, update }
}
function lights(scene) {
  scene.add(new HemisphereLight(0xfffaff, 0x8996cb, 1.55))
  for (const [color, x, y, z, n] of [
    [0xfff3e7, 4, 7, 3, 2.1],
    [0xadcdff, -5, 2, -3, 3.8],
    [0xb4ffff, -3, 2, 4, 0.65],
  ]) {
    const light = new DirectionalLight(color, n)
    light.position.set(x, y, z)
    scene.add(light)
  }
}
export function renderer(canvas) {
  const options = {
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: false,
    powerPreference: 'low-power',
  }
  const context = canvas.getContext('webgl2', options)
  if (!context) return software(canvas)
  const gl = new WebGLRenderer({ canvas, context, ...options })
  gl.outputColorSpace = SRGBColorSpace
  gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8))
  const scene = new Scene(),
    cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 30)
  lights(scene)
  let width, height
  const human = mannequin(false),
    ghost = mannequin(true)
  scene.add(human.root, ghost.root)
  cam.position.set(0, 0, 6)
  function draw({ w, h, motion, mode, rotation }) {
    if (!w || !h) return
    if (w !== width || h !== height) {
      gl.setSize(w, h, false)
      width = w
      height = h
    }
    const overlay = mode === 'ghost',
      solo = mode === 'split'
    human.root.visible = mode === 'model'
    const span = overlay ? 1 : Math.max(2.42, ((solo ? 1.85 : 3.72) * h) / w)
    cam.top = span / 2
    cam.bottom = -span / 2
    cam.left = (-span * w) / h / 2
    cam.right = -cam.left
    cam.updateProjectionMatrix()
    if (overlay) {
      // Adjust for the camera's projection and the original image coordinates.
      const size = Math.max(0.001, motion.scale)
      ghost.update(motion.overlay.map((p) => p.map((x) => x / size)))
      ghost.root.scale.setScalar(size)
      ghost.root.position.set(0, 0, 0)
      ghost.root.rotation.set(0, 0, 0)
    } else {
      for (const [model, points, side] of [
        [human, motion.self, -1],
        [ghost, motion.ghost, 1],
      ]) {
        if (!model.root.visible) continue
        model.update(points)
        model.root.scale.setScalar(1)
        model.root.position.set(solo ? 0 : ((side * span * w) / h) * 0.238, -0.993, 0)
        model.root.rotation.set(0.065, rotation, 0, 'YXZ')
      }
    }
    gl.render(scene, cam)
  }
  function dispose() {
    scene.traverse((m) => {
      if (m.isMesh) {
        m.geometry.dispose()
        m.material.dispose()
      }
    })
    materials.clear()
    gl.dispose()
    gl.forceContextLoss()
  }
  return { draw, dispose }
}
// Orthographic projection for mobile browsers without WebGL2.
function software(canvas) {
  const ctx = canvas.getContext('2d')
  function draw({ w, h, mode, rotation, motion }) {
    canvas.width = w * 1.5
    canvas.height = h * 1.5
    ctx.scale(1.5, 1.5)
    const s = Math.min(h / 2.42, w / (mode === 'split' ? 1.85 : 3.72))
    const overlay = mode === 'ghost'
    function model(p, color, cx) {
      const c = Math.cos(rotation),
        d = Math.sin(rotation)
      const v = p.map(([x, y, z]) =>
        overlay
          ? [x * h + w / 2, h / 2 - y * h, z]
          : [cx + s * (x * c + z * d), h / 2 + s * (0.993 - y), z * c - x * d],
      )
      v.push(mid(v[1], v[2]), mid(v[7], v[8]))
      const k = overlay ? motion.scale * h : s
      ctx.lineCap = 'round'
      for (const [a, b, size] of [
        [1, 2, 0.14],
        [15, 16, 0.29],
        [1, 3, 0.105],
        [2, 4, 0.105],
        [3, 5, 0.075],
        [4, 6, 0.075],
        [7, 9, 0.16],
        [8, 10, 0.16],
        [9, 11, 0.106],
        [10, 12, 0.106],
        [11, 13, 0.08],
        [12, 14, 0.08],
        [15, 0, 0.1],
        [0, 0, 0.2],
      ].sort(([a], [b]) => v[a][2] - v[b][2])) {
        const r = (size * k) / 2
        const g = ctx.createLinearGradient(v[a][0] - r, v[a][1], v[a][0] + r, v[a][1])
        g.addColorStop(0, '#364656')
        g.addColorStop(0.4, color)
        g.addColorStop(1, color)
        ctx.strokeStyle = g
        ctx.lineWidth = r * 2
        ctx.beginPath()
        ctx.moveTo(v[a][0], v[a][1])
        ctx.lineTo(v[b][0] + 0.01, v[b][1])
        ctx.stroke()
      }
    }
    if (mode === 'model') model(motion.self, '#ff732f', w * 0.26)
    model(overlay ? motion.overlay : motion.ghost, '#61eddb', mode === 'model' ? w * 0.74 : w * 0.5)
  }
  return { draw, dispose() {} }
}
