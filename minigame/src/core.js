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
  const arsenal = typeof module !== 'undefined' ? require('./arsenal.js') : root.EmberArsenal
  const { units, squads, mods, level, stats } = arsenal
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
  // 任务简报对应当关部署，直接提示阵容或站位上的反制。
  const counters = [
    '',
    '夜鳐越障 · 剪翎优先防空',
    '刺轮冲锋 · 重甲接敌再集火',
    '炬眼标记 · 先摧毁照射车',
    '炉舌灼烧 · 用远炮保持距离',
    '垒门掩护 · 先破盾车再清站',
    '长钉架炮 · 夜鳐绕后点杀',
    '潮标抢站 · 及时入圈争夺',
    '弹仓供弹 · 优先切断补给',
    '震筒压制 · 分兵错开落点',
    '霜塔减速 · 后备提前换防',
    '坠星投弹 · 分散并部署防空',
    '云梭群修 · 用追隼截击',
    '刺轮突袭 · 盾车顶住路口',
    '追隼封空 · 剪翎护送机群',
    '垒门与云梭 · 先截补给艇',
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
    if (b.settled) return b.settled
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
      entry.gain = fielded ? (win ? 2 : 1) : win && b.sector > 5 && level(c.xp[i]) < 8 ? 1 : 0
      const before = level(c.xp[i])
      c.xp[i] += entry.gain
      entry.promoted = before < level(c.xp[i])
      entry.unlocked = arsenal.specs.some((s) => s.level > before && s.level <= level(c.xp[i]))
      c.damage[i] = clamp(c.damage[i] + (dead >= 2 ? 1 : -1), 0, 3)
    })
    c.round++
    c.scrap += rewards
    if (win) c.sector = nextFront(c)
    b.settled = { ...summary, lost, rewards, complete: c.held.length === sectors.length }
    return b.settled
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
      const specialist = ['', 'ram', 'dash', 'mark', 'ember', 'ram'][c.sector]
      deploy(b, map, c, -2, 1262, 400, ['ram', 'pike', 'kite', specialist])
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
    const side = group < -1 ? 1 : 0
    types.forEach((kind, i) => {
      const loc = map.near(x + ((i % 2) - 0.5) * 65, y + (Math.floor(i / 2) - 0.5) * 62)
      const profile = stats(c, group, i, kind)
      const hp = Math.round(profile.hp * (side ? 0.85 + 0.04 * Math.min(5, b.sector) : 1))
      b.troops.push({
        ...loc,
        ...profile,
        arrived: b.t,
        kind,
        group,
        side,
        id: ++b.serial,
        dir: side ? Math.PI : 0,
        aim: side ? Math.PI + 0.39 : 0.39,
        hp,
        max: hp,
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
        const rear =
          ['pike', 'rail', 'mortar'].includes(u.kind) && team.length >= 5 && b.points.includes(p)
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
  function advance(u, map, dt, time) {
    // 到达转角附近后，只要下一段已畅通就提前转弯，避免几台车同时挤向一个格心。
    while (u.path.length > 1 && distance(u, u.path[0]) < 55 && map.clear(u, u.path[1]))
      u.path.shift()
    const p = u.path[0]
    u.moving = !!p
    if (!p) return
    const d = distance(u, p)
    const slow = u.frozen > time ? 45 : u.snared > time ? u.snare : 0
    const jump = time - u.arrived < 8 ? u.fx?.jump || 0 : 0
    const k = Math.min(1, (u.speed * dt * (1 - slow / 100) * (1 + jump / 100)) / (d || 1))
    u.dir = Math.atan2(p.y - u.y, p.x - u.x)
    u.step += (dt * u.speed) / 8
    const x = u.x + (p.x - u.x) * k,
      y = u.y + (p.y - u.y) * k
    if (!units[u.kind].air && !map.free(x, y)) {
      route(map, u, u.path[u.path.length - 1])
      return
    }
    if (u.kind === 'dash') u.charge = Math.min(240, (u.charge || 0) + d * k)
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
  // 固定护甲只挡直击。同名光环、标记和减速取最强值，避免堆叠锁死。
  function nearby(live, u, kind, r) {
    return live.some(
      (v) => v !== u && v.kind === kind && v.side === u.side && v.hp > 0 && distance(u, v) <= r
    )
  }
  function harm(b, map, live, v, damage, sound, source, direct = false) {
    if (v.hp <= 0) return
    const fx = v.fx || {}
    if (direct && source.kind !== 'pike') {
      const armor = (units[v.kind].armor || 0) + (fx.armor || 0)
      damage = Math.max(2, damage - Math.max(0, armor - (source.fx?.pierce || 0)))
    }
    if (v.marked > b.t) damage *= 1.3
    if (map.protectedAt(v)) damage *= 0.7 * (1 - (fx.cover || 0) / 100)
    if (source) damage *= 1 - (units[source.kind].air ? fx.mesh || 0 : fx.cloak || 0) / 100
    if (!v.moving && fx.brace) damage *= 1 - fx.brace / 100
    if (v.hp < v.max / 2 && fx.last) damage *= 1 - fx.last / 100
    if (fx.bunker && b.points.some((p) => distance(v, p) < RADIUS)) damage *= 1 - fx.bunker / 100
    if (nearby(live, v, 'guard', 115)) {
      v.guarded = b.t + 0.45
      damage *= 0.72
    }
    if (fx.barrier && v.shield === undefined) v.shield = fx.barrier
    if (v.shield) {
      const taken = Math.min(v.shield, damage)
      damage -= taken
      v.shield -= taken
    }
    v.hp -= damage
    v.hurt = b.t
    v.flash = 0.14
    if (v.hp <= 0) {
      effect(b, 'boom', v.x, v.y, 0.85, { seed: v.id })
      sound('boom')
    }
    if (direct && fx.reflect && canHit(v, source)) harm(b, map, live, source, fx.reflect, sound, v)
  }
  function canHit(u, v) {
    const def = units[u.kind]
    return !def.heal && v.side !== u.side && (units[v.kind].air ? def.aa : !def.airOnly)
  }
  function strike(b, map, u, v, live, sound) {
    const def = units[u.kind],
      fx = u.fx || {}
    let hit = def.hit * u.power
    if (def.heal) {
      v.hp = Math.min(v.max, v.hp + hit)
      if (u.kind === 'tender')
        for (const w of live)
          if (
            w.side === u.side &&
            w !== v &&
            w !== u &&
            w.hp > 0 &&
            distance(w, v) <= 95 &&
            w.hp < w.max
          ) {
            w.hp = Math.min(w.max, w.hp + hit / 2)
            effect(b, 'heal', v.x, v.y, 0.15, { tx: w.x, ty: w.y })
          }
      return
    }
    if (units[v.kind].air) hit *= (u.kind === 'kite' ? 2.6 : 1) * (1 + (fx.flak || 0) / 100)
    if (v.hp < v.max / 2 && fx.execute) hit *= 1 + fx.execute / 100
    if (v.marked > b.t && fx.link) hit *= 1 + fx.link / 100
    if (u.kind === 'rail' && !u.moving) hit *= 1.65
    if (u.kind === 'dash' && u.charge >= 240) {
      hit += 40
      u.charge = 0
      effect(b, 'target', v.x, v.y, 0.3)
    }
    harm(b, map, live, v, hit, sound, u, true)
    if (u.kind === 'mark') v.marked = b.t + 3
    if (u.kind === 'frost') v.frozen = b.t + 2
    if (u.kind === 'falcon') v.silence = b.t + 0.3
    if (fx.jam) {
      if (!(v.snared > b.t) || v.snare <= fx.jam) {
        v.snared = b.t + 1.5
        v.snare = fx.jam
      }
    }
    if (u.kind === 'ember') {
      v.burning = b.t + 3
      v.fire = 12 * u.power
    }
    if (!units[v.kind].air && (fx.blast || u.kind === 'bomb' || u.kind === 'mortar')) {
      const radius = u.kind === 'bomb' ? 90 : u.kind === 'mortar' ? 85 : 72
      effect(b, 'burst', v.x, v.y, 0.33, { radius, side: u.side })
      for (const w of live) {
        if (w.hp <= 0 || w.side === u.side || units[w.kind].air) continue
        const dist = distance(w, v)
        if (u.kind === 'mortar' && dist <= 85) w.suppressed = b.t + 2
        if (w === v) continue
        const factor =
          (u.kind === 'bomb' && dist <= 90 ? 0.6 : 0) + (dist <= 72 ? (fx.blast || 0) / 100 : 0)
        if (factor) harm(b, map, live, w, hit * factor, sound, u)
      }
    }
  }
  function fight(b, map, u, live, dt, sound) {
    const def = units[u.kind],
      can = (v) => canHit(u, v)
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
    advance(u, map, dt, b.t)
    if (u.fx?.salve && b.t - u.hurt >= 4) u.hp = Math.min(u.max, u.hp + u.fx.salve * dt)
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
    const supplied = nearby(live, u, 'relay', 125)
    u.cooldown -=
      dt *
      (1 + ((u.fx?.haste || 0) + (u.moving ? 0 : u.fx?.anchor || 0)) / 100 + (supplied ? 0.3 : 0)) *
      (u.suppressed > b.t ? 0.65 : 1)
    u.flash = Math.max(0, u.flash - dt)
    u.aim = target ? Math.atan2(target.y - u.y, target.x - u.x) : u.moving ? u.dir : u.aim
    if (!target || u.silence > b.t || u.cooldown > 0 || u.order === '撤') return
    u.cooldown = def.delay
    const heavy = ['pike', 'rail', 'mortar', 'bomb'].includes(u.kind)
    const kind = def.heal ? 'heal' : heavy ? 'shell' : u.kind === 'ember' ? 'fire' : 'shot'
    strike(b, map, u, target, live, sound)
    effect(b, kind, u.x, u.y, 0.16, { tx: target.x, ty: target.y, side: u.side })
    if (!def.heal && target.hp > 0) sound(heavy ? 'shell' : 'shot')
  }
  function capture(b, live, dt, sound) {
    const count = [0, 0]
    for (const p of b.points) {
      const presence = [0, 0]
      for (const u of live)
        if (u.hp > 0 && !units[u.kind].air && distance(u, p) < RADIUS)
          presence[u.side] = Math.max(presence[u.side], 1 + (u.claim || 0))
      p.contested = !!(presence[0] && presence[1])
      p.rate = Math.max(...presence)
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
          p.progress += dt * p.rate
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
      if (b.sector === 5) {
        wave.push('pike')
        wave[0] = 'guard'
      }
      deploy(b, map, c, -4, 1360, b.wave % 2 ? 620 : 212, wave)
      b.nextAI = 0
    }
    if (b.t >= b.nextAI) {
      brain(b, map)
      b.nextAI = b.t + 1
    }
    const live = b.troops.filter((u) => u.hp > 0)
    // 先统一结算上一帧留下的灼烧，避免部署先后导致额外一次伤害。
    for (const u of live) if (u.burning >= b.t - 1e-6) harm(b, map, live, u, u.fire * DT, sound)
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
    sectors,
    theaters,
    counters,
    area,
    pages,
    restore,
    outcome,
    clamp,
    distance,
    campaign,
    open,
    ...arsenal,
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
