// 使用真实输入操作离线网页，只读本地存档做断言。仅接管动画帧时钟以便稳定复现。
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { resolve, join } = require('node:path')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const out = process.argv[2]
if (out) fs.mkdirSync(out, { recursive: true })
async function exercise(browser, touch) {
  const width = touch ? 844 : 1200,
    height = touch ? 390 : 720
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: touch ? 2 : 1,
    offline: true,
  })
  const errors = [],
    requests = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.text())
  })
  page.on('requestfailed', (r) => errors.push(r.failure().errorText))
  page.on('request', (r) => {
    requests.push(r.url().split('/').pop())
    assert(r.url().startsWith('file:'))
  })
  await page.addInitScript(() => {
    let next,
      ms = 1000
    window.requestAnimationFrame = (f) => {
      next = f
    }
    window.advance = (n) => {
      for (let i = 0; i < n; i++) next((ms += 200))
    }
  })
  const step = (frames = 1) => page.evaluate((n) => window.advance(n), frames)
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('emberline.v1')))
  const shot = async (label) => {
    if (out)
      await page.screenshot({ path: join(out, (touch ? 'touch-' : 'desktop-') + label + '.png') })
  }
  const click = (x, y, button = 'left') =>
    touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y, { button })
  const key = async (k) => {
    await page.keyboard.press(k)
    await step()
  }
  await page.goto(pathToFileURL(resolve(__dirname, '../index.html')).href)
  await step()
  await shot('map')
  if (touch) {
    await click(730, 330)
    await step()
    assert.equal((await save()).b.selected.length, 8)
    await shot('battle')
    const dev = await page.context().newCDPSession(page)
    async function drag(type, x, y) {
      await dev.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
      })
    }
    await click(235, 360)
    await drag('touchStart', 375, 120)
    await drag('touchMove', 380, 205)
    await drag('touchEnd')
    await click(813, 19)
    const before = (await save()).b
    assert.equal(before.selected.length, 4)
    assert(before.troops.filter((u) => u.group >= 0).every((u) => u.path.length === 0))
    await click(427, 164)
    await click(813, 19)
    await click(342, 222)
    await step()
    await click(145, 355)
    await click(422, 182)
    await step(41)
    await shot('contact')
    await step(24)
    await click(705, 360)
    assert.equal((await save()).b.calls, 1)
    await click(219, 270)
    await step(330)
    assert((await save()).result.win)
    await shot('win')
    await click(229, 333)
    await shot('hangar')
    await click(111, 144)
    await click(506, 76)
    await click(421, 351)
    await click(730, 351)
    assert.equal((await save()).c.ranks.plate, 2)
    assert.equal((await save()).c.kits[3][1], 'plate')
  } else {
    await click(855, 637)
    await shot('hangar')
    await click(200, 170)
    assert.equal((await save()).c.reserve, 0)
    await click(960, 170)
    await click(1110, 669)
    await step()
    await shot('battle')
    await page.mouse.move(36, 213)
    await page.mouse.down()
    await page.mouse.move(180, 345, { steps: 6 })
    await page.mouse.up()
    await key('Control+4')
    await key('a')
    await key('4')
    await click(1017, 341, 'right')
    await key('Space')
    const battle = (await save()).b
    assert.equal(battle.selected.length, 4)
    assert.deepEqual(battle.groups[3], battle.selected)
    assert(battle.troops.slice(0, 4).every((u) => u.lock > 0))
    await key('Space')
    await key('r')
    await key('Space')
    assert((await save()).b.troops.slice(0, 4).every((u) => u.order === '撤'))
    await key('Space')
    await key('s')
    await key('Space')
    assert((await save()).b.troops.slice(0, 4).every((u) => !u.path.length && u.order === '守'))
    await shot('pause')
    await click(477, 390)
    await step(280)
    let s = await save()
    assert.equal(s.result.win, false)
    assert.equal(s.c.scrap, 1)
    await shot('loss')
    await click(850, 559)
    await click(600, 341, 'right')
    await step(41)
    await shot('contact')
    await step(23)
    await key('f')
    s = await save()
    assert(s.b.calls === 1 && s.b.selected.length === 4)
    await click(303, 468, 'right')
    await step(32)
    await key('Space')
    const snapshot = (await save()).b
    assert(snapshot.points[0].owner === 0)
    assert(snapshot.troops.some((u) => u.group === 2 && u.x > 200))
    await page.reload()
    await step(11)
    await shot('reload')
    assert.deepEqual((await save()).b, snapshot)
    await key('Space')
    await step(300)
    s = await save()
    assert(s.result.win)
    assert.deepEqual(s.c.held, [0, 1])
    assert(s.c.xp[0] >= 3)
    await shot('win')
    await click(324, 558)
    await click(170, 221)
    await click(711, 107)
    await click(600, 665)
    await click(1020, 665)
    s = await save()
    assert.equal(s.c.ranks.plate, 2)
    assert.equal(s.c.kits[3][1], 'plate')
    assert.equal(s.c.scrap, 2)
    await shot('upgrade')
    await page.reload()
    await step()
    assert.deepEqual((await save()).c, s.c)
    await shot('front')
    await click(1050, 632)
    await step(5)
    assert.equal((await save()).b.sector, 2)
    await shot('salt')
    await key('Space')
    await click(710, 478)
    await click(736, 426)
    assert.equal((await save()).result.lost, 1)
    await click(553, 558)
    await click(1126, 34)
    await click(734, 420)
    assert.deepEqual((await save()).c.held, [0])
    assert.equal((await save()).c.round, 1)
  }
  assert.deepEqual(errors, [])
  console.log(JSON.stringify({ touch, width, height, requests, errors, passed: true }))
  await page.close()
}
;(async () => {
  const browser = await chromium.launch()
  try {
    console.log('Chromium', browser.version())
    await exercise(browser, false)
    await exercise(browser, true)
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
