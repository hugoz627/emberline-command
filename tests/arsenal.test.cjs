// 只替换阵位与敌我关系。装备、属性、射击、恢复和夺点全部推进真实模拟。
const { test } = require('node:test')
const assert = require('node:assert/strict')
const C = require('../minigame/src/core.js')
const near = (a, b) => assert(Math.abs(a - b) < 1e-6, a + ' != ' + b)
function arena(kind = 'ram', id, rank = 1, other = 'ram', setup = () => {}) {
  const c = C.campaign(),
    m = C.field(1)
  C.swap(c, 0, 0, kind)
  C.swap(c, 0, 1, other)
  if (id) {
    assert(C.equip(c, 0, 0, C.items[id].slot, id))
    for (let n = 1; n < rank; n++) assert(C.upgrade(c, 0, id, true))
  }
  setup(c)
  const b = C.start(c)
  b.nextAI = 999
  b.wave = 5
  const [u, v, w] = b.troops
  b.troops = [u, v]
  Object.assign(u, { x: 100, y: 400 })
  Object.assign(v, { x: 180, y: 400, side: 1, cooldown: 100 })
  Object.assign(w, { x: 180, y: 456, side: 1, cooldown: 100 })
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) C.tick(b, m, c)
  }
  const add = () => b.troops.push(w)
  return { c, b, m, u, v, w, tick, add }
}
function capture(kind, id, rank) {
  const { b, u, tick } = arena(kind, id, rank)
  b.troops = [u]
  const p = b.points[1]
  u.x = p.x
  u.y = p.y
  for (let i = 0; i < 100 && p.owner === -1; i++) tick()
  assert.equal(p.owner, 0)
  return +b.t.toFixed(2)
}
test('18 distinct roles deploy and perform on both starter and reserve teams', () => {
  const kinds = Object.keys(C.units)
  assert.equal(kinds.length, 18)
  const enemies = new Set()
  for (let i = 1; i <= 15; i++) {
    const c = { ...C.campaign(), sector: i },
      b = C.start(c),
      m = C.field(i)
    for (let n = 0; n < 470; n++) C.tick(b, m, c)
    for (const v of b.troops) if (v.side) enemies.add(v.kind)
  }
  for (const kind of kinds) {
    assert(enemies.has(kind), kind)
    const d = C.units[kind],
      { u, v, b, c, tick, m } = arena(kind, null, 1, d.airOnly ? 'wing' : 'ram')
    assert.equal(u.kind, kind)
    if (d.heal) {
      v.side = 0
      v.hp -= 50
    }
    const before = v.hp
    tick()
    assert(d.heal ? v.hp > before : v.hp < before, kind)
    C.swap(c, 2, 3, kind)
    b.t = 12
    assert(C.reinforce(b, m, c))
    assert.equal(C.selected(b)[3].kind, kind)
    console.log(JSON.stringify({ kind, delta: v.hp - before, enemy: true, reserve: true }))
  }
})
function guardLoss(distance) {
  const { b, u, v, w, tick, add } = arena('ram', null, 1, 'guard')
  u.cooldown = 100
  v.x = u.x
  v.y = u.y + distance
  v.side = 0
  w.x = 190
  w.y = 400
  w.cooldown = 0
  add()
  tick(80)
  return +(u.max - u.hp).toFixed(3)
}
function railHit(moving) {
  const { u, v, tick } = arena('rail')
  if (moving) u.path = [{ x: 100, y: 650 }]
  tick()
  return +(v.max - v.hp).toFixed(2)
}
test('Controlled comparisons for relay time, damage taken and damage dealt', () => {
  const data = {
    captureSeconds: ['lynx', 'flag'].map((k) => capture(k)).concat(capture('lynx', 'claim', 3)),
    damage4s: [guardLoss(180), guardLoss(72)],
    railDamage: [railHit(true), railHit(false)],
  }
  console.log(JSON.stringify(data))
  assert.deepEqual(data.captureSeconds, [4, 2.5, 2.7])
  near(data.damage4s[1], data.damage4s[0] * 0.72)
  assert(data.damage4s[0] > 0)
  assert.deepEqual(data.railDamage, [44, 75.2])
})
test('Charge, burn and aerial bombing hit real targets and discriminate between layers', () => {
  const a = arena('dash')
  a.v.x = 460
  a.u.path = [{ x: 440, y: 400 }]
  a.tick(48)
  near(a.v.max - a.v.hp, 50)
  assert(a.u.charge < 30)
  const f = arena('ember')
  f.tick()
  f.u.cooldown = 99
  f.tick(70)
  near(f.v.max - f.v.hp, 43)
  const z = arena('bomb')
  z.add()
  const air = { ...z.w, id: 99, kind: 'wing' }
  z.b.troops.push(air)
  z.tick()
  near(z.w.max - z.w.hp, 25.2)
  assert.equal(air.hp, air.max)
})
test('Mark, slow, suppression, ammo supply, air denial and repair resolve on the next unit', () => {
  const a = arena('mark')
  a.add()
  Object.assign(a.w, { side: 0, cooldown: 0 })
  a.tick()
  near(a.v.max - a.v.hp, 3 + 5 * 1.3)
  const f = arena('frost')
  f.v.path = [{ x: 180, y: 650 }]
  f.tick(10)
  near(f.v.y - 400, 86 * 0.55 * 0.5)
  const m = arena('mortar')
  m.add()
  m.tick(10)
  near(100 - m.w.cooldown, 0.65 * 0.5)
  const t = arena('relay')
  t.v.side = 0
  t.tick(10)
  near(100 - t.v.cooldown, 0.65)
  const z = arena('falcon', null, 1, 'wing')
  z.v.cooldown = 0
  z.add()
  z.tick(5)
  assert.equal(z.u.hp, z.u.max)
  assert.equal(z.w.hp, z.w.max)
  assert(z.v.hp < z.v.max)
  z.v.kind = 'kite'
  z.tick(4)
  assert(z.u.hp < z.u.max)
  const h = arena('tender')
  h.v.side = h.w.side = 0
  h.add()
  h.v.hp = h.w.hp = 40
  h.tick()
  near(h.v.hp, 50)
  near(h.w.hp, 45)
})
// 同一项目比较空槽、一档、二档、三档的实际收益。
function measure(id, r) {
  const kind = id === 'repair' ? 'medic' : id === 'flak' ? 'kite' : id === 'cloak' ? 'wing' : 'ram'
  const enemy =
    id === 'mesh' || id === 'flak'
      ? 'wing'
      : id === 'cloak'
        ? 'kite'
        : id === 'barrier'
          ? 'pike'
          : 'ram'
  const { b, u, v, w, tick, add } = arena(kind, r ? id : null, r, enemy)
  if (id === 'claim') return -capture(kind, r ? id : null, r)
  if (id === 'plate') return u.max
  if (id === 'drive' || id === 'jump') {
    u.path = [{ x: 100, y: 600 }]
    tick(10)
    return u.y
  }
  if (id === 'scope') {
    // 逐格测出第一次能开火的实际距离。
    for (let d = 200; d > 0; d--) {
      v.x = u.x + d
      tick()
      if (v.hp < v.max) return d
    }
  }
  if (id === 'haste') {
    u.cooldown = 20
    tick(20)
    return 20 - u.cooldown
  }
  if (id === 'blast') {
    add()
    tick()
    return w.max - w.hp
  }
  if (id === 'repair') {
    v.side = 0
    v.hp = 40
    tick()
    return v.hp - 40
  }
  if (id === 'jam') {
    v.path = [{ x: 180, y: 650 }]
    tick(10)
    return 450 - v.y
  }
  if (['force', 'pierce', 'execute', 'flak', 'link'].includes(id)) {
    if (id === 'execute') v.hp = 100
    if (id === 'link') v.marked = 3
    const hp = v.hp
    tick()
    return hp - v.hp
  }
  if (id === 'cover') {
    u.x = 330
    u.y = 339
    v.x = 244
    v.y = 339
  }
  if (id === 'bunker') {
    u.x = 720
    v.x = 800
  }
  if (id === 'last') u.hp = 100
  v.cooldown = 0
  u.cooldown = 99
  tick()
  if (id === 'salve') {
    v.cooldown = 99
    tick(100)
  }
  if (id === 'barrier') {
    v.cooldown = 0
    tick()
  }
  return id === 'reflect' ? v.max - v.hp : u.hp
}
for (const id of Object.keys(C.items))
  test('Live equipment tiers: ' + id, () => {
    const values = [0, 1, 2, 3].map((r) => +measure(id, r).toFixed(3))
    console.log(JSON.stringify({ id, values }))
    for (let i = 1; i < 4; i++) assert(values[i] > values[i - 1], id + ' ' + values)
  })
test('Shared blueprints, incompatible swaps, mass fitting, costs, cap and refunds', () => {
  assert.deepEqual(
    C.slots.map((_, i) => Object.values(C.items).filter((x) => x.slot === i).length),
    [8, 8, 8]
  )
  const c = C.campaign()
  assert.equal(C.equip(c, 0, 0, 1, 'pierce'), 0)
  assert.equal(C.equip(c, 1, 2, 0, 'pierce', true), 1)
  assert.equal(C.equip(c, 1, 0, 0, 'pierce'), 0)
  assert(!C.upgrade(c, 1, 'pierce'))
  c.scrap = 5
  assert(C.upgrade(c, 1, 'pierce'))
  assert.equal(c.scrap, 3)
  assert(C.upgrade(c, 0, 'pierce'))
  assert(!C.upgrade(c, 1, 'pierce'))
  assert.equal(C.rank(c, 1, 'pierce'), 3)
  for (let n = 0; n < 20; n++) {
    C.swap(c, 1, 2, 'medic')
    assert.equal(C.loadout(c, 1, 2)[0], 'pierce')
    assert.equal(C.start(c).troops[6].fx.pierce, undefined)
    C.swap(c, 1, 2, 'lynx')
    assert.equal(C.start(c).troops[6].fx.pierce, 4)
    C.equip(c, 1, 2, 0, null)
    C.equip(c, 1, 2, 0, 'pierce')
  }
  assert.equal(c.scrap, 0)
  const b = C.start(c)
  b.result = 'loss'
  C.settle(c, b)
  const raw = JSON.stringify(c)
  C.settle(c, b)
  assert.equal(JSON.stringify(c), raw)
})
test('Both specialization decisions affect combat; free first pick, paid change and XP limits', () => {
  const c = C.campaign()
  assert(!C.specialize(c, 0, 0, 1))
  c.xp[0] = 6
  assert(C.specialize(c, 0, 0, 0))
  assert(!C.specialize(c, 0, 1, 0))
  assert(!C.specialize(c, 0, 0, 1))
  c.scrap = 1
  assert(!C.specialize(c, 0, 0, 0))
  assert(C.specialize(c, 0, 0, 1))
  assert.equal(c.scrap, 0)
  assert.equal(C.level(999), 8)
  for (let i = 1; i <= 8; i++) assert.equal(C.level((i - 1) * 3), i)
  function battle(first, second) {
    const a = arena('ram', null, 1, 'ram', (c) => {
      c.xp[0] = 21
      C.specialize(c, 0, 0, first)
      C.specialize(c, 0, 1, second)
    })
    a.tick()
    const damage = a.v.max - a.v.hp
    a.tick(8)
    const cd = a.u.cooldown
    a.u.path = [{ x: 100, y: 600 }]
    a.tick(5)
    return { damage, cd, hp: a.u.max, y: a.u.y, range: a.u.range }
  }
  const base = battle(-1, -1),
    attack = battle(0, 0),
    defense = battle(1, 1)
  assert(attack.damage > base.damage && attack.y > base.y)
  assert(defense.hp > base.hp && defense.cd < base.cd && defense.range > base.range)
  near(defense.damage, base.damage)
})
test('Warnings distinguish no ground, no usable ground weapons and no anti-air', () => {
  const c = C.campaign()
  c.roster = C.squads.map(() => Array(4).fill('wing'))
  assert(C.warning(c).blocked)
  c.roster = c.roster.map(() => Array(4).fill('medic'))
  assert(C.warning(c).blocked)
  C.swap(c, 2, 2, 'ram')
  assert.match(C.warning(c).text, /首发/)
  C.swap(c, 0, 0, 'ram')
  assert.match(C.warning(c).text, /对空/)
  assert(!C.warning(c).blocked)
  C.swap(c, 1, 0, 'kite')
  assert(!C.warning(c).text)
})

test('Old team bonuses survive unequip and reload without resource conversion', () => {
  const c = C.campaign()
  c.gear = [0, 1, 2]
  c.scrap = 3
  c.xp = [12, 11, 10]
  const saved = JSON.stringify({ version: 1, c, b: null, result: null })
  for (let n = 0; n < 4; n++) {
    const state = C.restore(JSON.parse(saved))
    assert.equal(JSON.stringify(state), saved)
    const round = state.c
    const b = C.start(round)
    b.t = 12
    C.reinforce(b, C.field(1), round)
    assert.equal(b.troops[0].max, Math.round(C.units.ram.hp * 1.25))
    near(b.troops[4].speed, C.units.pike.speed * 1.3)
    near(C.selected(b)[0].range, C.units.lynx.range * 1.18)
    near(b.troops[0].power, 1.36)
    C.equip(round, 0, 0, 1, null)
    C.equip(round, 0, 0, 1, 'plate')
    assert.equal(C.rank(round, 0, 'plate'), 2)
    assert.equal(round.scrap, 3)
    assert(C.upgrade(round, 0, 'plate'))
    assert.equal(C.rank(round, 1, 'plate'), 3)
    assert.equal(round.scrap, 0)
  }
})
test('Reload during overlapping effects preserves fire, shield, orders and squad profiles', () => {
  const c = C.campaign()
  C.swap(c, 0, 0, 'ember')
  C.equip(c, 0, 0, 1, 'barrier')
  C.equip(c, 0, 0, 2, 'jam')
  const b = C.start(c),
    map = C.field(1)
  const u = b.troops[0],
    v = b.troops.find((v) => v.side)
  b.troops = [u, v]
  b.nextAI = 999
  Object.assign(v, { x: u.x + 88, y: u.y, cooldown: 0 })
  C.tick(b, map, c)
  assert(v.burning > b.t && v.snared > b.t && u.shield > 0)
  const saved = C.restore(JSON.parse(JSON.stringify({ version: 1, c, b, result: null })))
  for (let n = 0; n < 60; n++) {
    C.tick(b, map, c)
    C.tick(saved.b, map, saved.c)
  }
  assert.deepEqual(JSON.parse(JSON.stringify(b)), JSON.parse(JSON.stringify(saved.b)))
})
