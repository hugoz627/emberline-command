// 可选的旧版兼容回归。让 1.0.0 自己从空档打通五关，收集它实际写出的字符串。
const assert = require('node:assert/strict')
const { join } = require('node:path')
module.exports = function legacySaves(directory) {
  const game = require(join(directory, 'minigame/src/game.js'))
  function boot() {
    let raw
    const ctx = new Proxy(
      { createLinearGradient: () => ({ addColorStop() {} }) },
      { get: (obj, k) => obj[k] || (() => {}) }
    )
    const create = (width, height) => ({ width, height, getContext: () => ctx })
    const g = game({
      canvas: create(1200, 720),
      create,
      read: (k) => {
        assert.equal(k, 'emberline.v1')
        return raw
      },
      write: (k, v) => {
        assert.equal(k, 'emberline.v1')
        raw = v
      },
    })
    g.resize(1200, 720)
    const step = (n = 1) => {
      for (let i = 0; i < n; i++) g.frame(0.2)
    }
    const click = (x, y) => {
      g.down(x, y)
      g.up(x, y)
    }
    const key = (k) => {
      g.key(k)
      g.frame(0)
    }
    g.frame(0)
    return { step, click, key, g, get: () => JSON.parse(raw), raw: () => raw }
  }
  const prev = boot()
  const saves = {}
  for (let id = 1; id <= 5; id++) {
    prev.click(1030, 635)
    assert.equal(prev.get().b.sector, id)
    const m = prev.get().b.points
    const focus = (p) => prev.click((p.x * 5) / 6, 340.5 + ((p.y - 400) * 5) / 6)
    focus(m[1])
    prev.step(20)
    if (id === 3) {
      prev.g.key('7', true)
      prev.key(' ')
      saves.battle = prev.raw()
      prev.key(' ')
    }
    prev.step(43)
    prev.key('f')
    // 移动镜头后从小地图重置，保证南站可见。
    prev.click(87, 671)
    focus(m[id === 5 ? 2 : 0])
    prev.step(735)
    const r = prev.get().result
    console.log('Legacy mission', id, r.win, r.score.map(Math.round))
    assert(r.win)
    if (id === 5) saves.result = prev.raw()
    if (id <= 3) {
      prev.click(324, 558)
      prev.click(205 + 390 * (id - 1), 122)
      prev.click(208, 670)
      prev.click(958, 670)
    } else prev.click(553, 558)
    if (id === 2) saves.partial = prev.raw()
    if (id === 5) saves.complete = prev.raw()
  }

  assert.equal(JSON.parse(saves.result).result.complete, true)
  assert.equal(JSON.parse(saves.complete).c.sector, -1)
  return saves
}
