import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
try {
  const p = await browser.newPage({ viewport: { width: 375, height: 812 } })
  p.setDefaultTimeout(9000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  await p.goto('http://127.0.0.1:3031/')
  const wave = p.getByRole('slider', { name: 'Posizione video' })
  const time = async () => Number(await wave.getAttribute('aria-valuenow'))
  await wave.press('End')
  assert.equal(await time(), 6.36)
  await wave.press('Home')
  assert.equal(await time(), 0)
  await click('A · Inizio')
  assert.ok(await p.getByText('B · Fine').isDisabled())
  for (let i = 0; i < 8; i++) await wave.press('ArrowRight')
  await click('B · Fine')
  const interval = p.getByText('320 ms · 8 frame')
  await interval.waitFor()
  await p.locator('.player video').evaluate((v) => {
    window.wraps = 0
    v.addEventListener('seeked', () => {
      if (v.currentTime < 0.01) window.wraps++
    })
  })
  await click('Loop')
  await p.waitForFunction(() => window.wraps >= 3)
  await click('Pausa')
  assert.ok((await time()) < 0.36)
  await wave.press('End')
  assert.equal(await p.getByText('Loop', { exact: true }).getAttribute('aria-pressed'), 'false')
  await click('Salva analisi')
  await p.locator('.toast').waitFor()
  await p.reload()
  await click('Storico')
  const search = p.getByRole('searchbox')
  await search.fill('lancio')
  await click('Mostra tutte le analisi')
  await search.fill('AGONISTA')
  await p.locator('.history article button').first().click()
  await interval.waitFor()
  const download = p.waitForEvent('download')
  await click('Scarica PDF')
  await (await download).saveAs('/tmp/trackiq-loop.pdf')
  await click('Cancella intervallo')
  assert.ok(await p.getByText('Loop', { exact: true }).isDisabled())
  await click('Fantasma')
  const opacity = p.locator('.guideBar input')
  const before = await time()
  await opacity.press('ArrowLeft')
  assert.equal(await time(), before)
  await click('Confronto')
  await p.getByLabel('Dopo', { exact: true }).selectOption('3')
  assert.doesNotMatch(await p.locator('.compare p').innerText(), /Differenza/)
  await p.getByLabel('Fase di allineamento').selectOption('2')
  await p.waitForFunction(
    () => Math.abs(document.querySelector('.pair video').currentTime - 4.2) < 0.01,
  )
  assert.ok(await p.getByRole('checkbox').isChecked())
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth === innerWidth))
  assert.deepEqual(errors, [])
  console.log('Intervallo, loop, navigazione, ricerca e allineamento OK')
} finally {
  await browser.close()
}
