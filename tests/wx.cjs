// 在无 DOM 的独立上下文内运行真实微信入口。绘图替身只检查调用，不模拟像素。
const vm = require('node:vm')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const storage = {},
  labels = new Set()
const read = () => JSON.parse(storage['emberline.v1'])
let commands = 0,
  writes = 0
function boot() {
  let time = 10000,
    raf
  const handlers = {},
    modules = {}
  const wx = {
    getWindowInfo: () => ({
      windowWidth: 900,
      windowHeight: 425,
      pixelRatio: 2,
      safeArea: { left: 29, right: 871, top: 0, bottom: 417 },
    }),
    getMenuButtonBoundingClientRect: () => ({ bottom: 32 }),
    getStorageSync: (key) => storage[key],
    setStorageSync: (key, value) => {
      writes++
      storage[key] = value
    },
    createCanvas() {
      const ctx = {
        createLinearGradient: () => ({ addColorStop() {} }),
        fillText: (t) => labels.add(t),
      }
      for (const op of 'fillRect beginPath closePath moveTo lineTo fill stroke save translate scale arc restore drawImage rect clip rotate'.split(
        ' '
      )) {
        ctx[op] = (...args) => {
          commands++
          for (const n of args)
            if (typeof n === 'number' && !Number.isFinite(n))
              throw Error('Invalid canvas coordinate')
        }
      }
      return { getContext: () => ctx }
    },
  }
  for (const name of [
    'TouchStart',
    'TouchMove',
    'TouchEnd',
    'TouchCancel',
    'Show',
    'Hide',
    'WindowResize',
  ])
    wx['on' + name] = (cb) => {
      handlers[name] = cb
    }
  const context = vm.createContext({
    wx,
    Date: { now: () => time },
    requestAnimationFrame: (cb) => {
      raf = cb
    },
  })
  function load(file) {
    if (modules[file]) return modules[file].exports
    const m = (modules[file] = { exports: {} })
    const source = fs.readFileSync(file, 'utf8')
    vm.runInContext('(function(require,module,exports){' + source + '\n})', context, {
      filename: path.basename(file),
    })((p) => load(path.resolve(path.dirname(file), p)), m, m.exports)
    return m.exports
  }
  assert.equal(vm.runInContext('typeof document + typeof window', context), 'undefinedundefined')
  load(path.resolve(__dirname, '../minigame/game.js'))
  function step(n) {
    for (let i = 0; i < n; i++) {
      time += 200
      raf()
    }
  }
  function point(x, y) {
    return { clientX: 29 + x, clientY: 35 + y }
  }
  function gesture(x, y, X = x, Y = y) {
    handlers.TouchStart({ touches: [point(x, y)] })
    handlers.TouchMove({ touches: [point(X, Y)] })
    handlers.TouchEnd({ touches: [], changedTouches: [point(X, Y)] })
  }
  return { step, gesture, ...handlers }
}
const wx = boot()
assert(labels.has('烬线指挥官'))
wx.Show()
wx.step(1)
wx.gesture(743, 321)
assert.equal(read().b.sector, 1)
wx.gesture(231, 350)
wx.gesture(320, 235, 320, 135)
wx.Hide()
assert.equal(read().b.selected.length, 4)
assert(read().b.troops.every((u) => u.path.length === 0))
wx.Show()
wx.gesture(340, 215)
wx.gesture(421, 178)
wx.step(68)
wx.gesture(707, 348)
assert.equal(read().b.calls, 1)
wx.gesture(211, 269)
wx.step(12)
wx.Hide()
const saved = read()
assert(
  saved.b.t > 14 &&
    saved.b.points[0].owner === 0 &&
    saved.b.troops.some((u) => u.group === 2 && u.x > 200)
)
wx.step(120)
wx.Show()
wx.step(10)
wx.Hide()
assert.deepEqual(read(), saved)
const reloaded = boot()
reloaded.step(30)
reloaded.Hide()
assert.deepEqual(read(), saved)
reloaded.Show()
reloaded.gesture(421, 161)
reloaded.step(330)
assert.equal(read().result.win, true)
assert.deepEqual(read().c.held, [0, 1])
const score = read().result.score
reloaded.gesture(229, 326)
reloaded.gesture(113, 146)
assert(labels.has('换兵图鉴') && labels.has('追隼'))
reloaded.gesture(506, 72)
reloaded.gesture(408, 348)
reloaded.gesture(722, 348)
assert.equal(read().c.kits[3][1], 'plate')
assert.equal(read().c.ranks.plate, 2)
console.log(
  JSON.stringify({
    runtime: 'wx-mock',
    dom: false,
    commands,
    score,
    storage: true,
    background: true,
    reload: true,
    win: true,
    upgrade: true,
  })
)

// 隔离重启与切后台。所有体验步骤都不应触发存储写入。
function checkTrial(snapshot) {
  if (snapshot) storage['emberline.v1'] = snapshot
  else delete storage['emberline.v1']
  const count = writes
  const test = boot()
  const active = snapshot && read().b
  const enter = () => (active ? test.gesture(336, 270) : test.gesture(319, 24))
  enter()
  labels.clear()
  test.gesture(280, 71)
  assert(labels.has('断牙隘'))
  test.gesture(743, 321)
  assert(labels.has('退出体验模式') && labels.has('断牙隘'))
  test.step(36)
  test.Hide()
  test.Show()
  assert(labels.has('体验模式  ·  暂停'))
  test.gesture(336, 270)
  test.gesture(456, 71)
  test.gesture(472, 169)
  test.gesture(743, 321)
  test.step(1)
  assert(labels.has('退出体验模式') && labels.has('永昼心'))
  test.step(210)
  assert(labels.has('体验模式  ·  演练失利'))
  test.gesture(570, 321)
  test.gesture(812, 18)
  labels.clear()
  test.gesture(421, 313)
  assert(labels.has(active ? '战术暂停' : '烬线指挥官'))
  enter()
  // 在带安全区的画布上从基础编成换兵、装配、强化、越级选专精再重启。
  labels.clear()
  test.gesture(388, 25)
  test.gesture(617, 321)
  test.gesture(111, 145)
  assert(labels.has('全部 18'))
  test.gesture(223, 212)
  assert(labels.has('编入 垒门'))
  test.gesture(766, 342)
  test.gesture(360, 72)
  test.gesture(253, 343)
  test.gesture(735, 343)
  assert(labels.has('增压线圈 2'))
  test.gesture(756, 73)
  test.gesture(350, 160)
  assert(labels.has('强攻 已生效'))
  test.gesture(74, 343)
  assert(labels.has('退出体验模式'))
  test.step(20)
  test.Hide()
  labels.clear()
  const again = boot()
  again.Show()
  assert(labels.has(active ? '战术暂停' : '烬线指挥官'))
  assert(!labels.has('体验模式  ·  暂停'))
  assert.equal(storage['emberline.v1'], snapshot)
  assert.equal(writes, count)
}
checkTrial(storage['emberline.v1'])
checkTrial(JSON.stringify(saved))
checkTrial()
console.log(
  JSON.stringify({
    runtime: 'wx-mock',
    trialWrites: 0,
    restart: true,
    empty: true,
    existingBattle: true,
    crossTheater: true,
    armory: true,
  })
)
