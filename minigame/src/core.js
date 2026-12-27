// 世界坐标与界面分离，战斗每秒推进二十个固定步。
;(function (root) {
  'use strict'
  const W = 1440,
    H = 800,
    TILE = 40,
    COLS = 36,
    ROWS = 20,
    DT = 0.05,
    GOAL = 36,
    RADIUS = 92
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b))
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const units = {
    ram: {
      name: '砾锤',
      desc: '突击机甲 · 近战厚甲',
      hp: 255,
      speed: 86,
      range: 155,
      hit: 22,
      delay: 0.88,
      armor: 4,
    },
    lynx: {
      name: '砂狸',
      desc: '侦察轮车 · 高速夺点',
      hp: 122,
      speed: 132,
      range: 155,
      hit: 9,
      delay: 0.41,
    },
    pike: {
      name: '灯矛',
      desc: '履带重炮 · 远距破甲',
      hp: 148,
      speed: 62,
      range: 287,
      hit: 60,
      delay: 1.95,
    },
    kite: {
      name: '剪翎',
      desc: '双联高射 · 对空特效',
      hp: 155,
      speed: 86,
      range: 221,
      hit: 12,
      delay: 0.6,
      aa: true,
    },
    wing: {
      name: '夜鳐',
      desc: '浮翼炮艇 · 越障对地',
      hp: 126,
      speed: 148,
      range: 182,
      hit: 16,
      delay: 0.63,
      air: true,
    },
    medic: {
      name: '缝针',
      desc: '维修步机 · 修复友军',
      hp: 142,
      speed: 84,
      range: 176,
      hit: 16,
      delay: 0.78,
      heal: true,
    },
  }
  const squads = [
    { name: '炉心', types: ['ram', 'ram', 'lynx', 'kite'], job: '突击' },
    { name: '白芒', types: ['pike', 'pike', 'ram', 'medic'], job: '炮援' },
    { name: '风帆', types: ['lynx', 'lynx', 'wing', 'kite'], job: '奇袭' },
  ]
  const mods = [
    ['锻层装甲', '耐久 +25%'],
    ['涡流推进', '移速 +30%'],
    ['脉冲校准', '射程 +18%'],
  ]
  const fronts = typeof module !== 'undefined' ? require('./fronts.js') : root.EmberFronts
  const theaters = ['盐海盆地', '铜焰峡谷', '极夜潮汐']
  const area = (id) => (id < 1 ? theaters.length - 1 : Math.floor((id - 1) / 5))
  const sectors = [
    { name: '归港', pos: [0.12, 0.53], links: [1, 2] },
    {
      name: '落砂关',
      pos: [0.32, 0.28],
      links: [0, 2, 3, 4],
      zone: '赤砂边境',
      text: '夺回采砂场的信标。占住西站后，把重炮推进中央隘口。',
      points: [
        [362, 552],
        [720, 400],
        [1078, 248],
      ],
      blocks: [
        [6, 5, 5, 3],
        [12, 10, 2, 3],
        [15, 3, 5, 2],
        [17, 15, 5, 2],
        [22, 7, 2, 3],
        [25, 12, 5, 3],
      ],
      theme: 0,
    },
    {
      name: '蓝盐洼',
      pos: [0.36, 0.76],
      links: [0, 1, 3],
      zone: '冷凝盐湖',
      text: '盐湖干涸，北侧通道暴露。抢先布防，留意南岸的快车。',
      points: [
        [364, 242],
        [725, 582],
        [1070, 245],
      ],
      blocks: [
        [5, 9, 7, 2],
        [15, 6, 6, 4],
        [24, 9, 7, 2],
        [8, 15, 4, 2],
        [24, 15, 4, 2],
        [17, 1, 2, 2],
      ],
      theme: 1,
    },
    {
      name: '静雷坞',
      pos: [0.57, 0.49],
      links: [1, 2, 4, 5],
      zone: '废弃船坞',
      text: '船坞割裂了阵线。炮艇能越过残骸，地面部队需要绕行。',
      points: [
        [330, 398],
        [708, 177],
        [964, 606],
      ],
      blocks: [
        [12, 2, 2, 6],
        [12, 11, 2, 7],
        [19, 8, 2, 7],
        [24, 4, 5, 2],
        [27, 9, 4, 2],
        [5, 14, 3, 2],
      ],
      theme: 2,
    },
    {
      name: '雾脊台',
      pos: [0.77, 0.21],
      links: [1, 3, 5],
      zone: '凝霜高原',
      text: '冰脊上的风标即将熄灭。沿峡谷北上，拦截敌方援军。',
      points: [
        [508, 196],
        [576, 597],
        [1015, 406],
      ],
      blocks: [
        [6, 4, 2, 6],
        [10, 10, 6, 2],
        [17, 4, 5, 2],
        [19, 9, 2, 7],
        [26, 3, 4, 3],
        [25, 14, 5, 2],
      ],
      theme: 1,
    },
    {
      name: '晨灯塔',
      pos: [0.85, 0.71],
      links: [3, 4],
      zone: '熔炉内环',
      text: '重燃最后一座天线。守军拥有多架炮艇，务必带上剪翎。',
      points: [
        [421, 437],
        [865, 192],
        [857, 605],
      ],
      blocks: [
        [5, 4, 7, 2],
        [5, 15, 7, 2],
        [15, 5, 2, 10],
        [20, 9, 7, 2],
        [27, 3, 2, 3],
        [27, 14, 2, 3],
      ],
      theme: 0,
    },
    ...fronts,
  ]
  const pages = theaters.map((_, i) => {
    const first = i * 5 + 1
    const ids = [first, first + 1, first + 2, first + 3, first + 4]
    return i ? ids : [0, ...ids]
  })
  function campaign() {
    return {
      held: [0],
      sector: 1,
      reserve: 2,
      xp: [0, 0, 0],
      damage: [0, 0, 0],
      gear: [-1, -1, -1],
      scrap: 0,
      round: 1,
    }
  }
  function level(xp) {
    return Math.min(5, 1 + Math.floor(xp / 3))
  }
  function open(c, i) {
    if (!sectors[i] || i < 1 || c.held.includes(i)) return false
    if (i <= 5) return sectors[i].links.some((n) => c.held.includes(n))
    // 上个战区全部接通后建立永久补给线。两条分支都完成才可会师。
    if (i % 5 === 1) return pages[area(i) - 1].every((n) => c.held.includes(n))
    return sectors[i].links.filter((n) => n < i).every((n) => c.held.includes(n))
  }
  function nextFront(c) {
    return sectors.findIndex((_, i) => open(c, i))
  }
  function restore(data) {
    // 1.0.0 的第五场胜利可能停在旧结算页，已领取的战果不再结算。
    const { c, b, result } = data
    if (!b && !open(c, c.sector)) c.sector = nextFront(c)
    if (result) result.complete = c.held.length === sectors.length
    return data
  }
  function outcome(b) {
    const win = b.result === 'win'
    const report = squads.map((_, i) => {
      const all = b.troops.filter((u) => u.group === i)
      return { fielded: all.length > 0, dead: all.filter((u) => u.hp <= 0).length }
    })
    return { win, fought: b.sector, score: b.score, reason: b.reason, report }
  }
  function settle(c, b) {
    const summary = outcome(b)
    const { win, report } = summary
    const secured = win && pages[area(b.sector)].every((n) => n === b.sector || c.held.includes(n))
    const rewards = win ? (secured ? 5 : 3) : 1
    let lost = 0
    if (win) c.held.push(b.sector)
    else if (b.sector <= 5) {
      // 只撤去与后方仍然连通的边境据点，防止产生孤岛。
      lost =
        sectors[b.sector].links.find((n) => {
          if (!n || !c.held.includes(n)) return false
          const left = c.held.filter((k) => k !== n),
            connected = new Set([0])
          for (const j of connected)
            for (const i of sectors[j].links) if (left.includes(i)) connected.add(i)
          return (
            connected.size === left.length && sectors[b.sector].links.some((i) => connected.has(i))
          )
        }) || 0
      if (lost) c.held.splice(c.held.indexOf(lost), 1)
    }
    report.forEach((entry, i) => {
      const { fielded, dead } = entry
      // 新战区获胜时，未满级的轮休队也能从演训中得到经验。
      entry.gain = fielded ? (win ? 2 : 1) : win && b.sector > 5 && level(c.xp[i]) < 5 ? 1 : 0
      c.xp[i] += entry.gain
      c.damage[i] = clamp(c.damage[i] + (dead >= 2 ? 1 : -1), 0, 3)
    })
    c.round++
    c.scrap += rewards
    if (win) c.sector = nextFront(c)
    return { ...summary, lost, rewards, complete: c.held.length === sectors.length }
  }
  function service(c, i, mod) {
    if (mod === -1 && c.damage[i] && c.scrap >= 1) {
      c.scrap--
      c.damage[i] = 0
    } else if (mods[mod] && c.gear[i] !== mod && c.scrap >= 2) {
      c.scrap -= 2
      c.gear[i] = mod
    }
  }
  const tile = (x, y) => Math.floor(x / TILE) + Math.floor(y / TILE) * COLS
  const center = (n) => ({ x: (n % COLS) * TILE + 20, y: Math.floor(n / COLS) * TILE + 20 })
  function field(id) {
    const land = sectors[id],
      solid = new Set(),
      cover = new Set()
    for (const [x, y, w, h] of land.blocks) {
      for (let a = x; a < x + w; a++) for (let b = y; b < y + h; b++) solid.add(a + b * COLS)
      for (let a = x; a < x + w; a++) {
        cover.add(a + (y - 1) * COLS)
        cover.add(a + (y + h) * COLS)
      }
    }
    function free(x, y, r = 14) {
      if (x < r || x > W - r || y < r || y > H - r) return false
      return ![tile(x - r, y - r), tile(x + r, y - r), tile(x - r, y + r), tile(x + r, y + r)].some(
        (n) => solid.has(n)
      )
    }
    function near(x, y) {
      x = clamp(x, 20, W - 20)
      y = clamp(y, 20, H - 20)
      if (free(x, y)) return { x, y }
      let best,
        d = Infinity
      for (let n = 0; n < ROWS * COLS; n++) {
        const p = center(n),
          k = Math.hypot(x - p.x, y - p.y)
        if (!solid.has(n) && k < d) {
          best = p
          d = k
        }
      }
      return best
    }
    // 将障碍按单位半径扩张后与整条线段求交，避免采样漏掉擦边路径。
    const barriers = land.blocks.map(([x, y, w, h]) => [
      x * TILE - 14,
      y * TILE - 14,
      (x + w) * TILE + 14,
      (y + h) * TILE + 14,
    ])
    function clear(a, b) {
      const dx = b.x - a.x,
        dy = b.y - a.y
      for (const [l, t, r, d] of barriers) {
        if (
          Math.max(a.x, b.x) < l ||
          Math.min(a.x, b.x) >= r ||
          Math.max(a.y, b.y) < t ||
          Math.min(a.y, b.y) >= d
        )
          continue
        const entryX = dx ? (dx > 0 ? l - a.x : r - a.x) / dx : -Infinity
        const exitX = dx ? (dx > 0 ? r - a.x : l - a.x) / dx : Infinity
        const entryY = dy ? (dy > 0 ? t - a.y : d - a.y) / dy : -Infinity
        const exitY = dy ? (dy > 0 ? d - a.y : t - a.y) / dy : Infinity
        if (Math.max(0, entryX, entryY) <= Math.min(1, exitX, exitY)) return false
      }
      return true
    }
    function path(a, b) {
      if (clear(a, b)) return [b]
      const start = tile(a.x, a.y),
        goal = tile(b.x, b.y),
        prev = { [start]: -1 },
        queue = [start]
      for (let k = 0; k < queue.length && prev[goal] === undefined; k++) {
        const n = queue[k]
        for (const m of [n - 1, n + 1, n - COLS, n + COLS]) {
          if (
            m < 0 ||
            m >= COLS * ROWS ||
            Math.abs((n % COLS) - (m % COLS)) > 1 ||
            solid.has(m) ||
            prev[m] !== undefined
          )
            continue
          prev[m] = n
          queue.push(m)
        }
      }
      const points = [b]
      if (prev[goal] === undefined) return []
      for (let n = goal; n !== -1; n = prev[n]) points.unshift(center(n))
      const out = []
      for (let i = 0; i < points.length;) {
        let j = points.length - 1
        while (j > i && !clear(a, points[j])) j--
        a = points[j]
        out.push(a)
        i = j + 1
      }
      return out
    }
    return {
      land,
      solid,
      cover,
      free,
      near,
      clear,
      path,
      protectedAt: (u) => !units[u.kind].air && cover.has(tile(u.x, u.y)),
    }
  }
  function start(c) {
    const map = field(c.sector)
    const b = {
      sector: c.sector,
      t: 0,
      time: 150,
      score: [0, 0],
      troops: [],
      effects: [],
      serial: 0,
      reserve: c.reserve,
      points: map.land.points.map(([x, y], i) => ({
        x,
        y,
        name: 'ABC'[i],
        owner: -1,
        attack: -1,
        progress: 0,
        contested: false,
      })),
      calls: 0,
      nextAI: 0,
      wave: 0,
      selected: [],
      groups: {},
      result: '',
      reason: '',
    }
    let row = 0
    squads.forEach((s, i) => {
      if (i !== c.reserve) deploy(b, map, c, i, 130, 325 + row++ * 158)
    })
    deploy(b, map, c, -1, 218, 611, ['lynx', 'ram'])
    if (map.land.raids) sendRaids(b, map, c)
    else {
      deploy(b, map, c, -2, 1262, 400, ['ram', 'pike', 'kite', 'ram'])
      deploy(b, map, c, -3, 1270, 184, ['lynx', 'wing', 'ram'])
      if (c.sector > 2) deploy(b, map, c, -4, 1270, 593, ['ram', c.sector === 5 ? 'wing' : 'lynx'])
    }
    b.selected = b.troops.filter((u) => u.group >= 0).map((u) => u.id)
    return b
  }
  function deploy(
    b,
    map,
    c,
    group,
    x,
    y,
    types = c.roster ? c.roster[group] : squads[group].types
  ) {
    const side = group < -1 ? 1 : 0,
      gear = c.gear[group],
      lv = group < 0 ? 1 : level(c.xp[group])
    types.forEach((kind, i) => {
      const def = units[kind],
        loc = map.near(x + ((i % 2) - 0.5) * 65, y + (Math.floor(i / 2) - 0.5) * 62)
      const hp = Math.round(
        def.hp *
          (gear === 0 ? 1.25 : 1) *
          (1 - (c.damage[group] || 0) * 0.1) *
          (side ? 0.85 + 0.04 * Math.min(5, b.sector) : 1)
      )
      b.troops.push({
        ...loc,
        kind,
        group,
        side,
        id: ++b.serial,
        dir: side ? Math.PI : 0,
        aim: side ? Math.PI + 0.39 : 0.39,
        hp,
        max: hp,
        speed: def.speed * (gear === 1 ? 1.3 : 1),
        range: def.range * (gear === 2 ? 1.18 : 1),
        power: 1 + (lv - 1) * 0.09,
        cooldown: i * 0.12,
        path: [],
        order: '守',
        lock: 0,
        moving: false,
        flash: 0,
        step: 0,
        lastPlan: -1,
      })
    })
  }
  function effect(b, kind, x, y, life, more = {}) {
    b.effects.push({ kind, x, y, life, max: life, ...more })
  }
  function reinforce(b, map, c) {
    if (b.t < 12 || b.calls) return false
    b.calls++
    deploy(b, map, c, c.reserve, 90, 394)
    b.selected = b.troops.filter((u) => u.group === c.reserve).map((u) => u.id)
    for (const u of selected(b)) effect(b, 'ping', u.x, u.y, 0.8)
    return true
  }
  function selected(b) {
    return b.troops.filter((u) => u.hp > 0 && u.group >= 0 && b.selected.includes(u.id))
  }
  function route(map, u, p) {
    u.path = units[u.kind].air ? [p] : map.path(u, map.near(p.x, p.y))
  }
  function command(b, map, order, p, enemy) {
    const team = selected(b)
    if (!team.length) return
    if (order === '撤') p = { x: 125, y: 400 }
    if (enemy) p = enemy
    if (p) effect(b, enemy ? 'target' : 'ping', p.x, p.y, 0.85)
    // 螺旋阵型让突击单位分散占点，重炮在后排展开。
    team
      .sort((a, d) => (p ? distance(a, p) - distance(d, p) : 0))
      .forEach((u, i) => {
        u.lock = enemy ? enemy.id : 0
        u.order = order
        u.path = []
        u.lastPlan = -1
        if (!p || enemy) return
        const a = i * 2.4,
          r = 35 * Math.sqrt(i)
        const rear = u.kind === 'pike' && team.length >= 5 && b.points.includes(p)
        const offset = rear ? -126 : Math.cos(a) * r
        route(map, u, {
          x: clamp(p.x + offset, 20, W - 20),
          y: clamp(p.y + Math.sin(a) * r, 20, H - 20),
        })
      })
  }
  function sendRaids(b, map, c) {
    const raids = map.land.raids
    while (b.wave < raids.length && raids[b.wave].at <= b.t + 1e-6) {
      const { entry, types } = raids[b.wave]
      deploy(b, map, c, -2 - b.wave, ...entry, types)
      b.wave++
      b.nextAI = 0
    }
  }
  function brain(b, map) {
    for (const u of b.troops) {
      if (u.hp <= 0 || u.group >= 0) continue
      const [a, m, c] = b.points
      let p
      if (u.group === -1) p = a
      else if (map.land.raids) {
        const route = map.land.raids[-2 - u.group].route
        let leg = u.leg || 0
        p = b.points['ABC'.indexOf(route[leg])]
        if (leg + 1 < route.length && p.owner === 1 && !p.contested) {
          u.leg = ++leg
          p = b.points['ABC'.indexOf(route[leg])]
        }
      } else if (u.group === -2)
        p = m.owner === 1 && !m.contested && a.owner === 0 && b.t > 26 && u.kind === 'ram' ? a : m
      else if (u.group === -3) p = c.owner === 1 && !c.contested && u.kind !== 'ram' ? m : c
      else p = a.owner !== 1 ? a : m.owner !== 1 ? m : c
      if (p.name === u.goal && (u.path.length || distance(u, p) < RADIUS)) continue
      u.goal = p.name
      route(map, u, { x: p.x + Math.cos(2.4 * u.id) * 64, y: p.y + Math.sin(2.4 * u.id) * 64 })
    }
  }
  function advance(u, map, dt) {
    // 到达转角附近后，只要下一段已畅通就提前转弯，避免几台车同时挤向一个格心。
    while (u.path.length > 1 && distance(u, u.path[0]) < 55 && map.clear(u, u.path[1]))
      u.path.shift()
    const p = u.path[0]
    u.moving = !!p
    if (!p) return
    const d = distance(u, p),
      k = Math.min(1, (u.speed * dt) / (d || 1))
    u.dir = Math.atan2(p.y - u.y, p.x - u.x)
    u.step += (dt * u.speed) / 8
    const x = u.x + (p.x - u.x) * k,
      y = u.y + (p.y - u.y) * k
    if (!units[u.kind].air && !map.free(x, y)) {
      route(map, u, u.path[u.path.length - 1])
      return
    }
    u.x = x
    u.y = y
    if (k === 1) u.path.shift()
  }
  function separate(a, d, map) {
    if (!!units[a.kind].air !== !!units[d.kind].air) return
    const r = distance(a, d)
    if (r > 49) return
    const push =
        Math.min((49 - r) * 0.32, a.path.length > 1 || d.path.length > 1 ? 0.75 : 8) / (r || 1),
      dx = (a.x - d.x || 0.01) * push,
      dy = (a.y - d.y) * push
    for (const [u, k] of [
      [a, 1],
      [d, -1],
    ]) {
      const x = u.x + dx * k,
        y = u.y + dy * k
      if (map.free(x, y) || units[u.kind].air) {
        u.x = clamp(x, 16, W - 16)
        u.y = clamp(y, 16, H - 16)
      }
    }
  }
  function fight(b, map, u, live, dt, sound) {
    const def = units[u.kind],
      can = (v) => v.side !== u.side && (!units[v.kind].air || def.aa)
    let lock = u.lock && live.find((v) => v.id === u.lock && v.hp > 0)
    if (u.lock && !lock) {
      u.lock = 0
      u.path = []
      u.order = '守'
    }
    if (lock) {
      if (distance(u, lock) > u.range * (can(lock) && !def.heal ? 0.94 : 0.64)) {
        if (b.t - u.lastPlan > 0.45) {
          route(map, u, lock)
          u.lastPlan = b.t
        }
      } else u.path = []
    }
    advance(u, map, dt)
    if (!u.path.length && !lock) u.order = '守'
    u.cover = map.protectedAt(u)
    let target = null,
      best = Infinity
    for (const v of live) {
      if (v.hp <= 0 || v === u) continue
      if (def.heal ? v.side !== u.side || v.hp >= v.max : !can(v)) continue
      const r = distance(u, v)
      if (r > u.range) continue
      const weight = def.heal ? v.hp / v.max : v === lock ? -1 : r * (units[v.kind].air ? 0.18 : 1)
      if (weight < best) {
        target = v
        best = weight
      }
    }
    u.cooldown -= dt
    u.flash = Math.max(0, u.flash - dt)
    u.aim = target ? Math.atan2(target.y - u.y, target.x - u.x) : u.moving ? u.dir : u.aim
    if (!target || u.cooldown > 0 || u.order === '撤') return
    u.cooldown = def.delay
    const heavy = u.kind === 'pike',
      kind = def.heal ? 'heal' : heavy ? 'shell' : 'shot'
    const hit = def.hit * u.power * (units[target.kind].air && def.aa ? 2.6 : 1)
    if (def.heal) target.hp = Math.min(target.max, target.hp + hit)
    else {
      target.hp -=
        Math.max(2, hit - (heavy ? 0 : units[target.kind].armor || 0)) *
        (map.protectedAt(target) ? 0.7 : 1)
      target.flash = 0.14
    }
    effect(b, kind, u.x, u.y, 0.16, { tx: target.x, ty: target.y, side: u.side })
    if (target.hp <= 0) {
      effect(b, 'boom', target.x, target.y, 0.85, { seed: target.id })
      sound('boom')
    } else if (!def.heal) sound(heavy ? 'shell' : 'shot')
  }
  function capture(b, live, dt, sound) {
    const count = [0, 0]
    for (const p of b.points) {
      const presence = [false, false]
      for (const u of live)
        if (u.hp > 0 && !units[u.kind].air && distance(u, p) < RADIUS) presence[u.side] = true
      p.contested = presence[0] && presence[1]
      if (!p.contested) {
        const side = presence[0] ? 0 : presence[1] ? 1 : -1
        if (side < 0 || side === p.owner) {
          p.progress = 0
          p.attack = -1
        } else {
          if (p.attack !== side) {
            p.progress = 0
            p.attack = side
          }
          p.progress += dt
          if (p.progress >= 4 - 1e-6) {
            p.owner = side
            p.progress = 0
            p.attack = -1
            effect(b, 'ping', p.x, p.y, 0.8)
            sound('capture')
          }
        }
      }
      if (p.owner >= 0 && !p.contested) count[p.owner]++
    }
    for (const i of [0, 1])
      if (
        count[i] >= 2 &&
        b.points.every(
          (p) => !sectors[b.sector].required?.includes(p.name) || (p.owner === i && !p.contested)
        )
      )
        b.score[i] = Math.min(GOAL, b.score[i] + dt * (count[i] === 3 ? 2 : 1))
  }
  function tick(b, map, c, sound = () => {}) {
    if (b.result) return
    b.t += DT
    b.time = Math.max(0, 150 - b.t)
    b.effects = b.effects.filter((e) => (e.life -= DT) > 0)
    if (map.land.raids) sendRaids(b, map, c)
    else if (b.t > 22 + 24 * b.wave && b.wave < 5) {
      b.wave++
      const wave = ['lynx', b.sector >= 4 ? 'wing' : 'ram']
      if (b.sector === 5) wave.push('pike')
      deploy(b, map, c, -4, 1360, b.wave % 2 ? 620 : 212, wave)
      b.nextAI = 0
    }
    if (b.t >= b.nextAI) {
      brain(b, map)
      b.nextAI = b.t + 1
    }
    const live = b.troops.filter((u) => u.hp > 0)
    for (let i = 0; i < live.length; i++) {
      const u = live[i]
      if (u.hp <= 0) continue
      fight(b, map, u, live, DT, sound)
      for (let j = 0; j < i; j++) separate(u, live[j], map)
    }
    capture(b, live, DT, sound)
    if (Math.max(...b.score) >= GOAL - 1e-6 || !b.time) {
      b.result = b.score[0] > b.score[1] ? 'win' : 'loss'
      b.reason = b.time ? '中继传输完成' : '倒计时结束'
    }
  }
  const api = {
    W,
    H,
    DT,
    GOAL,
    RADIUS,
    units,
    squads,
    mods,
    sectors,
    theaters,
    area,
    pages,
    restore,
    outcome,
    clamp,
    distance,
    campaign,
    open,
    level,
    settle,
    service,
    field,
    start,
    selected,
    reinforce,
    command,
    tick,
  }
  if (typeof module !== 'undefined') module.exports = api
  else root.EmberCore = api
})(typeof globalThis === 'undefined' ? this : globalThis)
