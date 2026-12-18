import { spawnSync } from 'node:child_process'
import { accessSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const windows = process.platform === 'win32'
const python = process.env.PYTHON || (windows ? 'py' : 'python3.12')
const pythonArgs = windows && !process.env.PYTHON ? ['-3.12'] : []
const interpreter = windows ? '.venv/Scripts/python.exe' : '.venv/bin/python'

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(command + ' non riuscito')
}

try {
  run(python, [
    ...pythonArgs,
    '-c',
    'import sys; assert sys.version_info[:2] == (3, 12), "Serve Python 3.12"',
  ])
  for (const command of ['ffmpeg', 'ffprobe', 'curl']) {
    const result = spawnSync(command, [command === 'curl' ? '--version' : '-version'])
    if (result.status !== 0) throw new Error(command + ' assente dal PATH')
  }
  run(process.execPath, [process.env.npm_execpath, 'ci', '--no-audit', '--no-fund'])
  run(python, [...pythonArgs, '-m', 'venv', '.venv'])
  accessSync(interpreter)
  run(interpreter, ['-m', 'pip', 'install', '-r', 'requirements.txt'])
  run(process.execPath, ['model.mjs'])
  run(process.execPath, [process.env.npm_execpath, 'run', 'build'])
  console.log('Setup completato. Avvia con npm start e apri http://127.0.0.1:3031')
} catch (error) {
  console.error('Setup TrackIQ Local:', error.message)
  process.exitCode = 1
}
