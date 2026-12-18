import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/usr/bin/chromium' })
const p = await b.newPage()
p.on('pageerror', console.log)
p.on('console', (m) => console.log(m.type(), m.text().slice(0, 200)))
await p.goto('http://127.0.0.1:3031')
await p.waitForTimeout(1000)
for (const width of [1440, 390, 1280, 1024, 320, 768]) {
  await p.setViewportSize({ width, height: 900 })
  await p.waitForTimeout(250)
  console.log(
    width,
    await p.evaluate(() => [
      document.documentElement.scrollWidth,
      ...['video', 'canvas', '.viewport', '.stage'].map((t) => [
        document.querySelector(t)?.offsetWidth,
        document.querySelector(t)?.offsetHeight,
      ]),
      document.querySelector('video')?.currentTime,
    ]),
  )
  await p.screenshot({ path: '/tmp/s' + width + '.jpg', quality: 92, fullPage: true })
}
await b.close()
