import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { profile, groups } from './src/sports.js'
import { stamp, frameTime, angle, analyze, manualMetrics } from './src/analysis.js'
assert.match(profile('10000 m').focus, /fatica/)
assert.match(profile('5000 m').focus, /falcata/)
const sample = JSON.parse(readFileSync('src/data/sprint.json'))
assert.equal(
  manualMetrics({
    data: { aspect: 1 },
    drawings: [
      {
        tool: 'line',
        pts: [
          [0, 0],
          [0.5, 0],
        ],
      },
      {
        tool: 'line',
        pts: [
          [0, 0],
          [1, 0],
        ],
      },
    ],
    reference: 2,
  }).at(-1)[1],
  '4.00 m',
)
assert.equal(stamp(59.999), '01:00.00')
assert.equal(frameTime(8, sample), 6.36)
assert.equal(angle([1, 0], [0, 0], [0, 1]), 90)
for (const g of groups)
  for (const e of g.slice(2)) {
    const cfg = profile(e)
    assert.ok(cfg.focus)
    const r = analyze(sample, e, 'Master')
    assert.ok(r.fixes.length <= 3 && r.drills.length === 3 && r.scores.length === 4)
    assert.ok(r.times.every((t, i) => !i || r.times[i - 1] < t))
  }
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  '-i',
  'public/clips/start.mp4',
  '-t',
  '2',
  '-vf',
  'crop=404:720',
  '-an',
  '/tmp/portrait.mp4',
])
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
const p = await b.newPage({ viewport: { width: 1366, height: 850 }, acceptDownloads: true })
const errors = []
p.setDefaultTimeout(16000)
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.message)
})
p.on('console', (m) => {
  if (['warning', 'error'].includes(m.type())) {
    console.log(m.text().slice(0, 200))
    errors.push(m.text())
  }
})
const btn = (name) => p.getByRole('button', { name, exact: true })
const click = async (n) => btn(n).click()
const player = p.locator('.player video')
const state = () =>
  player.evaluate((v) => ({
    time: v.currentTime,
    rate: v.playbackRate,
    muted: v.muted,
    paused: v.paused,
  }))
const ready = () =>
  p.waitForFunction(() => {
    const v = document.querySelector('.player video')
    return v && v.readyState >= 2 && !v.seeking && v.currentTime > 0
  })
const snap = (file) => p.screenshot({ path: '/tmp/' + file + '.jpg', quality: 94, fullPage: true })
try {
  await p.goto('http://127.0.0.1:3031/')
  await ready()
  await snap('main')
  assert.ok(Math.abs((await state()).time - 4.92) < 0.003)
  await click('Fotogramma successivo')
  assert.ok(Math.abs((await state()).time - 4.96) < 0.003)
  await click('Fotogramma precedente')
  await click('Velocità')
  await click('0.25x')
  assert.equal((await state()).rate, 0.25)
  await click('Riproduci')
  await p.waitForTimeout(650)
  await click('Pausa')
  assert.ok((await state()).time > 4.95)
  await click('Disattiva audio')
  assert.equal((await state()).muted, true)
  await click('Attiva audio')
  await click('Zoom')
  await click('Schermo intero')
  await p.waitForTimeout(300)
  await snap('full')
  await p.keyboard.press('Escape')
  await click('Zoom')
  await click('Zoom')
  await click('Ripristina zoom')
  await click('Mostra o nascondi posa')
  for (const [tool, n] of [
    ['Linea di riferimento', 2],
    ['Misura angolo', 3],
    ['Asse verticale', 1],
    ['Traiettoria', 5],
  ]) {
    await click(tool)
    for (let i = 0; i < n; i++)
      await p.locator('canvas').click({ position: { x: 100 + i * 30, y: 100 + (i % 2) * 40 } })
    await click('Annulla disegno')
  }
  await click('Gestisci marker')
  await p.getByPlaceholder('Nome del marker').fill('Appoggio')
  await p.keyboard.press('Enter')
  await p.locator('.phase.custom').click()
  await p.locator('.phase').nth(1).click()
  assert.ok(Math.abs((await state()).time - 1.8) < 0.004)
  await p.locator('.fix').nth(1).click()
  assert.ok(Math.abs((await state()).time - 2.4) < 0.004)
  await click('Metriche')
  await click('Esercizi')
  assert.equal(await p.locator('article.fix').count(), 3)
  await p.locator('.demoCard').nth(2).click()
  await ready()
  await snap('jumpui')
  await p.locator('.demoCard').nth(1).click()
  await ready()
  await click('Salva analisi')
  await p.waitForSelector('.toast')
  await click('Storico')
  await p.locator('.history article button').first().click()
  await click('Confronto')
  await click('Riproduci insieme')
  await p.waitForTimeout(500)
  await click('Pausa')
  const ts = await p.locator('.pair video').evaluateAll((v) => v.map((i) => i.currentTime))
  assert.ok(ts[0] > 0.05 && Math.abs(ts[0] - ts[1]) < 0.15)
  await p.getByRole('checkbox').check()
  await click('Avanti')
  await click('Indietro')
  await click('Analisi')
  console.log('Player, strumenti, report, demo, storico e confronto OK')
  await click('Nuova analisi')
  await click('Field Events · Salti e lanci')
  await p.locator('#event').selectOption({ label: 'Lancio del disco' })
  await click('Master')
  await snap('upload')
  await p.locator('input[type=file]').setInputFiles('/tmp/portrait.mp4')
  await p.locator('.rights input').check()
  await click('Avvia analisi')
  await p.locator('dialog').waitFor({ state: 'detached', timeout: 120000 })
  await p.waitForTimeout(700)
  await snap('portrait')
  const ratio = await p.locator('canvas').evaluate((el) => el.clientWidth / el.clientHeight)
  assert.ok(Math.abs(ratio - 404 / 720) < 0.01)
  await click('Salva analisi')
  await p.waitForTimeout(250)
  await p.reload()
  await click('Storico')
  await p.locator('.history article').first().waitFor()
  assert.equal(await p.locator('.history article').count(), 2)
  await p.locator('.history article button').first().click()
  await click('Nuova analisi')
  await p.locator('input[type=file]').setInputFiles('public/clips/sprint.mp4')
  await p.locator('.rights input').check()
  await click('Avvia analisi')
  await p.locator('dialog').waitFor({ state: 'detached', timeout: 160000 })
  await ready()
  await click('Metriche')
  await snap('real')
  await click('Nuova analisi')
  await snap('price')
  await click('Chiudi')
  const download = p.waitForEvent('download')
  await click('Scarica PDF')
  const pdf = await download
  await pdf.saveAs('/tmp/report.pdf')
  assert.ok(readFileSync('/tmp/report.pdf').length > 3000)
  await click('Confronto')
  await snap('compare')
  await click('Storico')
  await p.locator('.history .icon').first().click()
  await p.locator('dialog .primary').click()
  await p.waitForTimeout(300)
  assert.equal(await p.locator('.history article').count(), 1)
  console.log('Upload locale, PDF, confronto, eliminazione OK')
  await click('Analisi')
  for (const width of [320, 375, 390, 430, 580, 640, 768, 930, 1024, 1180, 1280, 1440, 1920]) {
    await p.setViewportSize({ width, height: 820 })
    await p.waitForTimeout(100)
    const rect = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
    assert.ok(rect[0] === rect[1], JSON.stringify(rect))
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await p.locator('.demoCard').first().click()
  await ready()
  await click('Demo')
  await p.locator('dialog .demoCard').first().click()
  await ready()
  await snap('mobile')
  await click('Zoom')
  await snap('mobileZoom')
  await click('Nuova analisi')
  await snap('mobileUpload')
  await click('Chiudi')
  await click('Profilo')
  await p.locator('.privacy summary').click()
  await click('Chiudi')
  assert.deepEqual(errors, [])
  console.log('Responsive, profilo, console OK')
} catch (e) {
  await snap('fail')
  console.error(e)
  process.exitCode = 1
} finally {
  await b.close()
}
