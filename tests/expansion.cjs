// 独立浏览器上下文里注入测试档。只观察画布标签和存储调用，操作均走真实网页事件。
const { chromium } = require('playwright')
const { resolve, join } = require('node:path')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const C = require('../minigame/src/core.js')
const out = process.argv[2]
if (out) fs.mkdirSync(out, { recursive: true })
const url = pathToFileURL(resolve(__dirname, '../index.html')).href
const previous = process.argv[4] ? require('./continuity.cjs')(process.argv[4]) : null
const legacy = process.argv[3] ? require('./legacy.cjs')(resolve(process.argv[3])) : null

// 使用旧规则逐步构造已有进度、带编队的在途战斗和停留在结算页的通关档。
function fixture(count, stage = 'map') {
  if (legacy && (count === 2 || count === 5)) {
    const key = stage === 'map' ? (count === 2 ? 'partial' : 'complete') : stage
    return JSON.parse(legacy[key])
  }
  const api = C
  const c = api.campaign()
  let b = null,
    result = null
  for (let i = 1; i <= count; i++) {
    const battle = api.start(c)
    battle.result = 'win'
    battle.score = [36, 0]
    battle.reason = '中继传输完成'
    if (i === count) battle.troops[0].hp = battle.troops[1].hp = 0
    result = api.settle(c, battle)
    if (i <= 3) api.service(c, i - 1, 0)
  }
  if (count === 5) {
    c.sector = -1
    result.complete = true
    if (result.rewards === 5) {
      c.scrap -= 2
      result.rewards = 3
    }
    for (const item of result.report) delete item.fielded
  }
  if (stage === 'battle') {
    b = api.start(c)
    const m = api.field(c.sector)
    b.groups[6] = b.selected.slice(0, 3)
    api.command(b, m, '行', b.points[1])
    for (let i = 0; i < 84; i++) api.tick(b, m, c)
  }
  return {
    version: 1,
    c,
    b,
    result: stage === 'result' ? result : null,
    quiet: true,
    brief: false,
    cam: { x: 650, y: 424, z: 1.3 },
  }
}
async function exercise(browser, touch) {
  const width = touch ? 740 : 1200,
    height = touch ? 360 : 720
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: touch ? 2 : 1,
    offline: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.text())
  })
  page.on('request', (r) => assert(r.url().startsWith('file:')))
  page.on('requestfailed', (r) => errors.push(r.failure().errorText))
  await page.addInitScript(() => {
    let now = 1000,
      next
    window.writes = 0
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (...args) {
      window.writes++
      return write.apply(this, args)
    }
    const fill = CanvasRenderingContext2D.prototype.fillText
    window.labels = []
    CanvasRenderingContext2D.prototype.fillText = function (t, x, y, ...args) {
      if (this.canvas.isConnected) {
        const p = this.getTransform().transformPoint({ x, y })
        window.labels.push([t, p.x / devicePixelRatio, p.y / devicePixelRatio])
      }
      fill.call(this, t, x, y, ...args)
    }
    window.requestAnimationFrame = (f) => {
      next = f
    }
    window.advance = (n) => {
      for (let i = 0; i < n; i++) {
        window.labels = []
        next((now += 250))
      }
    }
  })
  const step = (n = 1) => page.evaluate((n) => window.advance(n), n)
  const shot = async (name) => {
    if (out)
      await page.screenshot({ path: join(out, (touch ? 'touch-' : 'desktop-') + name + '.png') })
  }
  const state = () =>
    page.evaluate(() => ({ raw: localStorage.getItem('emberline.v1'), writes: window.writes }))
  const data = async () => JSON.parse((await state()).raw)
  const tap = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
  const label = async (name, click = false, n = 0) => {
    const labels = await page.evaluate(() => window.labels)
    const target = labels.filter(([t]) => (typeof name === 'string' ? t === name : name.test(t)))[n]
    assert(target, String(name) + ' missing from ' + labels.map((item) => item[0]).join(', '))
    if (click) {
      await tap(target[1], target[2])
      await step()
    }
    return target
  }
  const hit = (name, n) => label(name, true, n)
  const seed = async (snapshot) => {
    await hide()
    await page.evaluate((s) => localStorage.setItem('emberline.v1', JSON.stringify(s)), snapshot)
    await page.reload()
    await step()
    assert.deepEqual(await state(), { raw: JSON.stringify(snapshot), writes: 0 })
  }
  const hide = () => page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.goto(url)
  await step()
  const empty = await state()
  assert.deepEqual(empty, { raw: null, writes: 0 })
  await hit('体验模式')
  await hit(/^铜焰峡谷/)
  await shot('canyon')
  for (let id = 1; id <= 15; id++) {
    if (id % 5 === 1) await hit(new RegExp('^' + C.theaters[C.area(id)]))
    await hit(String(id).padStart(2, '0'))
    await label(new RegExp('^任务 ' + String(id).padStart(2, '0')))
  }
  await shot('polar')
  await hit('自由整备')
  await hit(/^基础/)
  await label(/Lv.1/)
  await hit('砾锤')
  await shot('atlas')
  for (const d of Object.values(C.units)) await label(d.name)
  for (const name of ['砂狸', '灯矛', '剪翎', '夜鳐', '缝针', '砾锤']) {
    await hit(
      name,
      (await page.evaluate((t) => window.labels.filter((v) => v[0] === t).length, name)) - 1
    )
    await hit('编入 ' + name)
  }
  await hit('战术')
  await hit('涡流推进')
  await hit('装配本机')
  await hit('免费强化')
  await label('涡流推进 2')
  await hit('武器')
  await hit('脉冲校准')
  await hit('装配本机')
  await label('脉冲校准 1')
  await hit('卸下本机')
  await label('空槽')
  await hit('小队专精')
  await hit('阵地')
  await hit('强攻')
  await label('已生效', false, 1)
  await hit(/编队总览/)
  await hit(/^首发/)
  await hit(/^满配/)
  await label(/Lv.8/)
  await hit(/^首发/, 1)
  await step(10)
  await shot('trial-hangar')
  await hit('返回地图')
  await hit(/^立即开战/)
  await label('退出体验模式')
  await label('永昼心')
  await hit(/^B  /)
  await step(47)
  await shot('polar-battle')
  await hit(/^调后备/)
  await hit(/^C  /)
  await step(12)
  await hide()
  await step()
  await label(/^体验模式.*暂停/)
  await shot('trial-pause')
  await hit('重玩本场')
  await step(180)
  await label(/^体验模式.*失利/)
  await shot('trial-loss')
  await hit(/^立即重试/)
  await hit('暂停')
  await hit('换关整备')
  await hit(/^盐海盆地/)
  await hit(/^立即开战/)
  await hit(/^B  /)
  await step(49)
  await hit(/^调后备/)
  await hit(/^A  /)
  await step(240)
  await label(/^体验模式.*胜利/)
  await shot('trial-win')
  await hit(/^立即重试/)
  await hit('暂停')
  await hit('返回战役')
  await label('烬线指挥官')
  assert.deepEqual(await state(), empty)
  // 正式机库的换兵、兼容、套用、强化、重选和恢复，均通过画布事件进行。
  const build = fixture(8)
  build.c.xp.fill(16)
  build.c.damage.fill(0)
  build.c.sector = 9
  await seed(build)
  await hit('机库整备')
  await hit('砾锤')
  await hit('支援')
  await hit('潮标')
  await hit('编入 潮标')
  await hit('战术')
  await hit('抢点旗')
  await hit('整队套用 ×4')
  await hit('强化 ◆2')
  await step(11)
  await shot('claim')
  await hit('武器')
  await hit('空爆引信')
  await hit('不兼容')
  await label(/仅限对空/)
  await hit('钨芯弹')
  await hit('装配本机')
  await hit('换兵图鉴')
  await hit('云梭')
  await hit('编入 云梭')
  await hit('战术')
  await label(/留槽停用/)
  await hit('换兵图鉴')
  await hit('潮标')
  await hit('编入 潮标')
  await hit('小队专精')
  await hit('强攻')
  await hit('阵地')
  await hit('铁壁')
  await step(10)
  await shot('specialize')
  const changed = await data()
  assert.equal(changed.c.scrap, build.c.scrap - 3)
  assert.deepEqual(changed.c.paths[0], [1, 1])
  assert.deepEqual(changed.c.kits[0], ['pierce', 'plate', 'claim'])
  assert.equal(changed.c.kits[3][2], 'claim')
  assert.equal(changed.c.ranks.claim, 2)
  assert.equal(changed.c.roster[0][0], 'flag')
  await hit('出 击')
  await hit(/^B  /)
  await step(30)
  await shot('squad-battle')
  await hit('暂停')
  const started = await data()
  assert.equal(started.b.troops[0].kind, 'flag')
  assert.equal(started.b.troops[0].fx.claim, 35)
  await page.reload()
  await step()
  await label('战术暂停')
  assert.deepEqual((await data()).b, started.b)
  await hit('继续战斗')
  await step(20)
  await hit(/^调后备/)
  await hit(/^A  /)
  await step(610)
  await shot('squad-result')
  const finished = await data()
  assert(finished.result.win)
  assert.equal(finished.c.scrap, changed.c.scrap + 3)
  await page.reload()
  await step()
  await label('中继接通')
  assert.deepEqual((await data()).c, finished.c)
  for (const snapshot of [fixture(2), fixture(2, 'battle'), fixture(5)]) {
    await seed(snapshot)
    const initial = await state()
    if (snapshot.b) await label('战术暂停')
    await hit('体验模式')
    await hit(/^铜焰峡谷/)
    await hit(/^立即开战/)
    await hit(/^B  /)
    await step(36)
    await shot('canyon-battle')
    await hit(/^(静音|音效)$/)
    await hit('暂停')
    await hit('撤离结算')
    await hit('确认')
    await label(/^体验模式.*失利/)
    await hit('返回战役')
    await label(snapshot.b ? '战术暂停' : '烬线指挥官')
    assert.deepEqual(await state(), initial)
    if (snapshot.b) {
      // 已有编队与在途战役下走完一次体验胜利和重试。
      await hit('体验模式')
      await hit('01')
      await hit(/^立即开战/)
      await hit(/^B  /)
      await step(49)
      await hit(/^调后备/)
      await hit(/^A  /)
      await step(240)
      await label(/^体验模式.*胜利/)
      await hit(/^立即重试/)
      await hit('暂停')
      await hit('返回战役')
      await label('战术暂停')
      assert.deepEqual(await state(), initial)
    }
    await hit('体验模式')
    await hit(/^极夜潮汐/)
    await hit(/^立即开战/)
    await step(20)
    await hide()
    assert.deepEqual(await state(), initial)
    await page.reload()
    await step()
    assert.deepEqual(await state(), initial)
    if (snapshot.b) {
      await hit('继续战斗')
      await hit('暂停')
      const current = await data()
      assert.deepEqual(current.b.groups, snapshot.b.groups)
      assert.deepEqual(current.cam, snapshot.cam)
      assert(current.b.t > snapshot.b.t)
      assert.deepEqual(current.c, snapshot.c)
    } else {
      await hit(/^出 击/)
      const current = await data()
      assert.deepEqual(current.c, {
        ...snapshot.c,
        sector: snapshot.c.sector === -1 ? 6 : snapshot.c.sector,
      })
      assert.equal(current.b.sector, current.c.sector)
    }
  }
  await seed(fixture(5, 'result'))
  await label('进军铜焰峡谷')
  await shot('legacy')
  await hit(/^进入新战区/)
  const recovered = (await data()).c
  assert.deepEqual(recovered, { ...fixture(5, 'result').c, sector: 6 })
  await hit(/^出 击/)
  await label('断牙隘')
  await step(30)
  await hit('暂停')
  const before = await state()
  await hit('体验模式')
  await hit(/^极夜潮汐/)
  await hit(/^立即开战/)
  await step(12)
  await hit('退出体验模式')
  assert.deepEqual(await state(), before)
  await hit('继续战斗')
  await hit('暂停')
  assert.equal((await data()).b.sector, 6)
  assert.deepEqual((await data()).c, recovered)
  // 跨区和最终通关由界面下达真实指令，起点采用隔离进度档。
  for (const id of [5, 10, 15]) {
    const snapshot = fixture(id - 1)
    snapshot.c.xp.fill(2 * (id - 1))
    snapshot.c.damage.fill(0)
    await seed(snapshot)
    await hit(/^出 击/)
    await hit(/^B  /)
    await step(46)
    await hit(/^调后备/)
    await hit(id === 15 ? /^C  / : id === 10 ? /^B  / : /^A  /)
    if (id === 10) {
      await step(6)
      await hit(/^1  炉心/)
      await hit(/^A  /)
    }
    await step(320)
    const final = await data()
    assert(final.result?.win, 'campaign ' + id)
    console.log(
      JSON.stringify({
        touch,
        cleared: id,
        next: final.c.sector,
        complete: final.result.complete,
        score: final.result.score.map(Math.round),
      })
    )
    assert.equal(final.result.complete, id === 15)
    assert.equal(final.c.sector, id === 15 ? -1 : id + 1)
    await shot('campaign-' + id)
    await page.reload()
    await step()
    if (id === 15) {
      await label(/^永昼降临/)
      await hit('战区地图')
      await label('战役完成')
      await label('接通 15/15')
      await shot('complete')
    } else {
      await hit(/^进入新战区/)
      await label(new RegExp('^任务 ' + String(id + 1).padStart(2, '0')))
      await hit(/^出 击/)
      assert.equal((await data()).b.sector, id + 1)
    }
  }
  const end = previous || require('./continuity.cjs')()
  for (const key of ['partial', 'battle', 'result', 'complete']) {
    const snapshot = end[key]
    await seed(snapshot)
    if (key === 'battle') {
      await label('战术暂停')
      await hit('继续战斗')
      await hit('暂停')
      const current = await data()
      assert.deepEqual(current.c, snapshot.c)
      assert.deepEqual(current.b.groups, snapshot.b.groups)
      assert(current.b.t > snapshot.b.t)
      continue
    }
    if (key === 'result') {
      await label(/^永昼降临/)
      await hit('战区地图')
      assert.deepEqual((await data()).c, snapshot.c)
    }
    if (key === 'partial') {
      await hit('机库整备')
      await hit('砾锤')
      await hit('防护')
      if (previous) await label('原队继承二档')
      await hit('卸下本机')
      await hit('装配本机')
      const after = await data()
      assert.equal(after.c.scrap, snapshot.c.scrap)
      assert.equal(after.c.kits[0][1], 'plate')
      assert.deepEqual(after.c.damage, snapshot.c.damage)
      await hit('出 击')
      await hit('暂停')
      const unit = (await data()).b.troops[0]
      assert.equal(unit.fx.plate, previous ? 25 : 34)
      continue
    }
    await label('战役完成')
    await hit('机库整备')
    await hit('砾锤')
    await hit('垒门')
    await hit('编入 垒门')
    const permanent = await state()
    await hit('带队演练')
    await hit('自由整备')
    await label('垒门')
    await hit(/^基础/)
    await hit('垒门')
    await hit('刺轮')
    await hit('编入 刺轮')
    await hit('武器')
    await hit('增压线圈')
    await hit('装配本机')
    await hit('免费强化')
    await hit('小队专精')
    await hit('强攻')
    await hit('阵地')
    await hit('出 击')
    await hit('暂停')
    await hit('重玩本场')
    await hit('暂停')
    await hit('换关整备')
    await hit('自由整备')
    await hit('刺轮')
    await hit('武器')
    await label('增压线圈 2')
    await hit('小队专精')
    await label('已生效', false, 1)
    await hit('返回战役')
    await label('已编入')
    assert.deepEqual(await state(), permanent)
    await page.reload()
    await step()
    await label('战役完成')
    assert.deepEqual((await state()).raw, permanent.raw)
  }
  const invalid = fixture(2)
  invalid.c.roster = C.squads.map(() => Array(4).fill('wing'))
  await seed(invalid)
  await hit(/^出 击/)
  await label('编队预警')
  await label('缺少地面兵，无法占站')
  await shot('warning')
  await hit('调整编队')
  await hit('夜鳐')
  await hit('垒门')
  await hit('编入 垒门')
  await hit('出 击')
  await label(/^全队无法对空/)
  await hit('仍然出击')
  assert.equal((await data()).b.sector, 3)
  console.log(
    JSON.stringify({
      touch,
      previous: !!previous,
      customRetry: true,
      completedTrial: true,
      warning: true,
    })
  )
  assert.deepEqual(errors, [])
  console.log(
    JSON.stringify({
      width,
      height,
      touch,
      offline: true,
      allMissions: true,
      winLossRetry: true,
      trialWrites: 0,
      legacy: !!process.argv[3],
      resume: true,
      errors,
    })
  )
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
