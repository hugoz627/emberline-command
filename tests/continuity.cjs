// 用正式规则从空档推进。可传入 1.1.0 的归档目录来生成真实旧模拟状态。
const { resolve } = require('node:path')
const assert = require('node:assert/strict')
const C = require('../minigame/src/core.js')
function campaign(old) {
  const api = old ? require(resolve(old, 'minigame/src/core.js')) : C
  const c = api.campaign(),
    checkpoints = {}
  function save(name, b = null, result = null) {
    checkpoints[name] = JSON.parse(
      JSON.stringify({
        version: 1,
        c,
        b,
        result,
        brief: false,
        quiet: true,
        cam: { x: 720, y: 400, z: 1 },
      })
    )
  }
  if (!old) {
    C.swap(c, 0, 2, 'flag')
    C.swap(c, 1, 0, 'rail')
    for (let i = 0; i < 3; i++) {
      C.equip(c, i, 0, 1, 'plate', true)
      C.equip(c, i, 0, 0, 'force', true)
    }
    C.equip(c, 0, 2, 2, 'claim')
    C.equip(c, 1, 3, 0, 'repair')
  }
  for (let id = 1; id <= 15; id++) {
    assert.equal(c.sector, id)
    assert(api.open(c, id))
    const map = api.field(id),
      b = api.start(c)
    const first = [8, 12].includes(id) ? 2 : 1
    const second = [6, 14, 15].includes(id) ? 2 : id === 10 ? 1 : 0
    api.command(b, map, '行', b.points[first])
    for (let n = 0; n < 3002 && !b.result; n++) {
      if (id === 9 && n === 100) {
        b.groups[6] = b.selected.slice(0, 4)
        save('battle', b)
      }
      if (n === 240) {
        assert(api.reinforce(b, map, c))
        api.command(b, map, '行', b.points[second])
      }
      if (n === 280 && [10, 14].includes(id)) {
        b.selected = b.troops.filter((u) => u.group === (id === 10 ? 0 : 1)).map((u) => u.id)
        api.command(b, map, '行', b.points[id === 10 ? 0 : 2])
      }
      api.tick(b, map, c)
    }
    assert.equal(b.result, 'win', 'sector ' + id)
    assert.equal(Math.round(b.score[0]), 36)
    const result = api.settle(c, b)
    if (id === 8) save('partial')
    if (id === 15) {
      save('complete')
      save('result', null, result)
    }
    if (old && id <= 3) api.service(c, id - 1, 0)
    if (!old) {
      if (id === 1) assert(C.upgrade(c, 0, 'plate'))
      if (id === 2) assert(C.upgrade(c, 0, 'force'))
      if (id === 5) assert(C.upgrade(c, 0, 'claim'))
      if (id === 7) assert(C.upgrade(c, 0, 'plate'))
      if (id === 11) assert(C.upgrade(c, 0, 'force'))
      if (id === 3 || id === 8)
        for (let i = 0; i < 3; i++) assert(C.specialize(c, i, id === 3 ? 0 : 1, i === 1 ? 1 : 0))
    }
    for (let i = 0; i < 3; i++) if (c.damage[i]) api.service(c, i, -1)
    assert(c.scrap >= 0)
    console.log(
      JSON.stringify({
        legacy: !!old,
        sector: id,
        score: b.score.map(Math.round),
        time: +b.t.toFixed(2),
        scrap: c.scrap,
        level: api.level(c.xp[0]),
      })
    )
  }
  assert.equal(c.round, 16)
  assert.equal(c.held.length, 16)
  return checkpoints
}
if (require.main === module) {
  campaign()
  if (process.argv[2]) campaign(process.argv[2])
}
module.exports = campaign
