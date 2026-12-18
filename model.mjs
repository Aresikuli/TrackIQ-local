import { createHash } from 'node:crypto'
import { readFile, writeFile, rename } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
const sha = '5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1'
const matches = (data) => createHash('sha256').update(data).digest('hex') === sha
if (!matches(await readFile('pose.task').catch(() => Buffer.alloc(0)))) {
  const url =
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task'
  const model = execFileSync('curl', ['--max-time', '90', '--retry', '2', '-fsSL', url], {
    maxBuffer: 12 * 1024 * 1024,
  })
  if (!matches(model)) throw new Error('Modello MediaPipe non valido')
  await writeFile('pose.task.tmp', model)
  await rename('pose.task.tmp', 'pose.task')
}
