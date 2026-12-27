const { test } = require('node:test')
const assert = require('node:assert/strict')
const C = require('../minigame/src/core.js')
function run(c, order, reinforce) {
  const b = C.start(c),
    m = C.field(c.sector)
  if (order) C.command(b, m, '行', b.points[1])
  for (let i = 0; i < 3020 && !b.result; i++) {
    if (i === 250 && reinforce) {
      assert(C.reinforce(b, m, c))
      assert(!C.reinforce(b, m, c))
      C.command(b, m, '行', b.points[0])
    }
    C.tick(b, m, c)
    for (const u of b.troops) if (!C.units[u.kind].air) assert(m.free(u.x, u.y))
  }
  return b
}
test('Five sectors are reachable, playable and connected', () => {
  const c = C.campaign()
  assert(C.open(c, 2))
  assert(!C.open(c, 4))
  for (let i = 1; i <= 5; i++) {
    assert.equal(c.sector, i)
    assert(C.open(c, i))
    const b = run(c, true, true)
    assert.equal(b.result, 'win')
    const r = C.settle(c, b)
    assert.equal(r.complete, i === 5)
    if (i <= 3) C.service(c, i - 1, 0)
  }
  assert.equal(c.held.length, 6)
  assert.equal(c.sector, -1)
  assert.equal(C.level(c.xp[0]), 4)
})
test('Idle loses, reinforcement changes the last sector outcome', () => {
  const c = C.campaign()
  assert.equal(run(c, false, false).result, 'loss')
  c.sector = 5
  assert.equal(run(c, true, false).result, 'loss')
  assert.equal(run(c, true, true).result, 'win')
})
test('Air support cannot capture, ground control freezes on contest and resumes', () => {
  const c = C.campaign(),
    m = C.field(1),
    b = C.start(c),
    p = b.points[1]
  b.nextAI = 200
  const a = b.troops[0],
    e = b.troops.find((u) => u.side)
  b.troops = [a, e]
  e.cooldown = a.cooldown = 100
  a.x = p.x
  a.y = p.y
  a.kind = 'wing'
  const step = (n) => {
    for (let i = 0; i < n; i++) C.tick(b, m, c)
  }
  step(100)
  assert.equal(p.progress, 0)
  assert.equal(p.owner, -1)
  a.kind = 'ram'
  step(40)
  const t = p.progress
  e.x = p.x + 56
  e.y = p.y
  step(60)
  assert(p.contested)
  assert.equal(p.progress, t)
  e.x += 152
  step(40)
  assert.equal(p.owner, 0)
  e.x = p.x + 56
  step(30)
  assert(p.contested)
  assert.equal(p.owner, 0)
  a.x -= 150
  step(80)
  assert.equal(p.owner, 1)
})
test('Anti-air, armor, cover and field repairs affect live combat', () => {
  const c = C.campaign(),
    m = C.field(1),
    b = C.start(c)
  b.nextAI = 200
  const a = b.troops[0],
    e = b.troops.find((u) => u.side),
    medic = b.troops.find((u) => u.kind === 'medic')
  b.troops = [a, e]
  a.x = 240
  a.y = 384
  e.x = 330
  e.y = 384
  e.kind = 'wing'
  e.cooldown = 100
  const hp = e.hp
  C.tick(b, m, c)
  assert.equal(e.hp, hp)
  a.kind = 'kite'
  C.tick(b, m, c)
  assert(e.hp < hp - 30)
  a.cooldown = 0
  e.kind = 'ram'
  const before = e.hp
  C.tick(b, m, c)
  const hit = before - e.hp
  assert.equal(hit, 8)
  e.y = 339
  a.cooldown = 0
  C.tick(b, m, c)
  assert(e.cover)
  assert(Math.abs(e.hp - (before - 1.7 * hit)) < 0.001)
  b.troops = [medic, a]
  medic.x = 186
  medic.y = 384
  medic.cooldown = 0
  a.hp -= 50
  const injured = a.hp
  C.tick(b, m, c)
  assert(a.hp > injured)
})
test('Ground routes avoid every obstacle edge and end in distinct formation slots', () => {
  for (let id = 1; id <= 5; id++) {
    const m = C.field(id),
      c = C.campaign()
    c.sector = id
    const b = C.start(c)
    b.troops = b.troops.filter((u) => u.group >= 0)
    b.wave = 5
    for (const p of b.points) {
      C.command(b, m, '行', p)
      for (let i = 0; i < 440; i++) {
        C.tick(b, m, c)
        for (const u of b.troops) assert(m.free(u.x, u.y))
      }
      assert(b.troops.every((u) => !u.path.length && C.distance(u, p) < 166))
      assert(b.troops.every((u) => b.troops.every((v) => u === v || C.distance(u, v) > 25)))
    }
  }
})
test('Attrition is recoverable via reserve rotation and repairs', () => {
  const c = C.campaign(),
    b = C.start(c)
  b.troops[0].hp = b.troops[1].hp = 0
  b.result = 'loss'
  C.settle(c, b)
  assert.equal(c.damage[0], 1)
  const weak = C.start(c)
  assert(weak.troops[0].max < b.troops[0].max)
  c.reserve = 0
  const rest = C.start(c)
  rest.result = 'loss'
  C.settle(c, rest)
  assert.equal(c.damage[0], 0)
  c.damage[0] = 3
  C.service(c, 0, -1)
  assert.equal(c.damage[0], 0)
  assert.equal(c.scrap, 1)
})
