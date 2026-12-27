// 联队名册、图纸与专精。机库预览和战场部署共用同一套计算。
;(function (root) {
  'use strict'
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
  const roles = ['前卫', '火力', '支援', '飞行']
  const notes = [
    [0, '每击抵消 4 点，怕破甲重炮'],
    [0, '轮式快车，先夺站再撤出火线'],
    [1, '无视固定护甲，装填慢，怕贴身'],
    [1, '优先对空，命中飞行器伤害 ×2.6'],
    [3, '越障扫射地面，避开防空火力'],
    [2, '优先抢修最低耐久比例的友机'],
  ]
  Object.values(units).forEach((d, i) => {
    ;[d.role, d.note] = notes[i]
  })
  function add(id, role, name, desc, hp, speed, range, hit, delay, note, flags = {}) {
    units[id] = { role, name, desc, hp, speed, range, hit, delay, note, ...flags }
  }
  add('guard', 0, '垒门', '盾阵车 · 护送', 292, 67, 122, 12, 0.9, '半径 115 内其他友军减伤 28%', {
    armor: 2,
  })
  add(
    'dash',
    0,
    '刺轮',
    '冲槌车 · 破阵',
    172,
    110,
    104,
    14,
    0.65,
    '行进 240 蓄满，下一击追加 40 伤害'
  )
  add(
    'ember',
    0,
    '炉舌',
    '喷火坦克 · 灼烧',
    195,
    77,
    130,
    11,
    0.7,
    '引燃 3 秒，每秒基础 12 伤害，刷新时长'
  )
  add(
    'rail',
    1,
    '长钉',
    '轨道狙击 · 架炮',
    102,
    60,
    340,
    48,
    2.25,
    '静止时伤害 +65%，移动射击无加成'
  )
  add(
    'mortar',
    1,
    '震筒',
    '震荡臼炮 · 压制',
    145,
    66,
    248,
    25,
    1.7,
    '落点 85 内地面敌军装填速度 −35% 持续 2 秒'
  )
  add(
    'mark',
    2,
    '炬眼',
    '照射车 · 标记',
    124,
    93,
    235,
    7,
    0.89,
    '标记空地目标 3 秒，受到伤害 +30%',
    { aa: true }
  )
  add(
    'frost',
    2,
    '霜塔',
    '干扰车 · 减速',
    139,
    78,
    204,
    9,
    0.85,
    '命中空地目标减速 45% 持续 2 秒',
    { aa: true }
  )
  add('flag', 2, '潮标', '信标车 · 抢站', 138, 115, 126, 8, 0.61, '占站速度 +60%，争夺时仍会冻结')
  add(
    'relay',
    2,
    '弹仓',
    '供弹车 · 协同',
    155,
    75,
    142,
    7,
    0.81,
    '半径 125 内其他友军装填速度 +30%'
  )
  add(
    'falcon',
    3,
    '追隼',
    '截击机 · 猎空',
    110,
    179,
    230,
    26,
    0.72,
    '只打空中目标，命中后封锁开火 0.3 秒',
    { air: true, aa: true, airOnly: true }
  )
  add(
    'bomb',
    3,
    '坠星',
    '投弹机 · 面杀伤',
    138,
    113,
    119,
    42,
    2.1,
    '落点 90 内其他地面敌军承受 60% 溅射',
    { air: true }
  )
  add(
    'tender',
    3,
    '云梭',
    '补给艇 · 群修',
    105,
    121,
    141,
    10,
    0.9,
    '同时为目标 95 内其他友机恢复一半修量',
    { air: true, heal: true }
  )

  const slots = ['武器', '防护', '战术']
  const items = {}
  function item(id, slot, name, scope, desc, ...values) {
    items[id] = { id, slot, name, scope, values, describe: (r) => desc.replace('#', values[r - 1]) }
  }
  item('force', 0, '增压线圈', '攻击', '单次火力 +#%', 8, 14, 20)
  item('pierce', 0, '钨芯弹', '非破甲', '无视固定护甲 # 点', 2, 3, 4)
  item('blast', 0, '破片舱', '对地', '溅射半径 72 内其他地面敌军 #% 伤害', 15, 25, 35)
  item('haste', 0, '快拆弹链', '通用', '装填速度 +#%', 9, 16, 23)
  item('scope', 0, '脉冲校准', '通用', '射程 +#%', 10, 18, 25)
  item('flak', 0, '空爆引信', '对空', '对空伤害 +#%', 18, 32, 46)
  item('repair', 0, '焊弧针', '维修', '维修量 +#%', 16, 28, 40)
  item('execute', 0, '残火弹', '攻击', '对半血以下目标伤害 +#%', 21, 34, 47)
  item('plate', 1, '锻层装甲', '通用', '耐久 +#%', 14, 25, 34)
  item('armor', 1, '陶瓷衬板', '地面', '固定护甲 +# 点', 1, 2, 3)
  item('barrier', 1, '应急盾', '通用', '首次受伤触发 # 点护盾', 27, 48, 69)
  item('reflect', 1, '反冲片', '攻击', '受直击向可攻击敌人反伤 # 点', 3, 5, 7)
  item('mesh', 1, '防空网', '地面', '承受飞行器伤害 −#%', 22, 35, 48)
  item('cloak', 1, '消光漆', '飞行', '承受地面伤害 −#%', 15, 26, 37)
  item('brace', 1, '驻锚板', '地面', '静止时减伤 #%', 9, 15, 21)
  item('last', 1, '封舱阀', '通用', '半血以下减伤 #%', 16, 25, 34)
  item('drive', 2, '涡流推进', '通用', '移速 +#%', 17, 30, 41)
  item('claim', 2, '抢点旗', '地面', '占站速度 +#%', 20, 35, 50)
  item('cover', 2, '掩体钩', '地面', '掩体内额外减伤 #%', 15, 24, 33)
  item('jump', 2, '急行箱', '通用', '入场后 8 秒移速 +#%', 37, 58, 79)
  item('bunker', 2, '哨所桩', '地面', '在站圈内减伤 #%', 10, 17, 24)
  item('salve', 2, '自愈泵', '通用', '受伤 4 秒后每秒自修 # 点', 4, 7, 10)
  item('jam', 2, '拦阻绳', '非减速攻击', '命中减速 #% 持续 1.5 秒', 16, 25, 34)
  item('link', 2, '共振灯', '攻击', '攻击被标记目标增伤 #%', 20, 35, 50)

  const specs = [
    {
      level: 3,
      choices: [
        ['强攻', '火力与维修 +12%'],
        ['铁壁', '耐久 +18%'],
      ],
    },
    {
      level: 6,
      choices: [
        ['游击', '移速 +22%，占站速度 +20%'],
        ['阵地', '静止装填 +25%，射程 +8%'],
      ],
    },
  ]
  const level = (xp) => Math.min(8, 1 + Math.floor(xp / 3))
  const bonus = (lv) => Math.min(4, lv - 1) * 9 + Math.max(0, lv - 5) * 3
  const rolesFor = (kind) => {
    const d = units[kind]
    return [
      '通用',
      d.air ? '飞行' : '地面',
      ...(d.heal
        ? ['维修']
        : [
            '攻击',
            kind !== 'frost' ? '非减速攻击' : '',
            d.aa ? '对空' : '',
            !d.airOnly ? '对地' : '',
            !d.airOnly && kind !== 'pike' ? '非破甲' : '',
          ]),
    ]
  }
  function target(kind) {
    const d = units[kind]
    return d.heal ? '友军' : d.airOnly ? '仅空' : d.aa ? '空地' : '对地'
  }
  const fits = (kind, id) => !!items[id] && rolesFor(kind).includes(items[id].scope)
  const roster = (c, i) => c.roster?.[i] || squads[i].types
  function swap(c, i, j, kind) {
    if (!units[kind]) return
    if (!c.roster) c.roster = squads.map((s) => s.types.slice())
    c.roster[i][j] = kind
  }
  // 旧改造由原队持有二档许可。未改装过的机位沿用旧件，不额外写档。
  const legacy = (c, i) => ['plate', 'drive', 'scope'][c.gear[i]]
  function loadout(c, i, j) {
    const kit = c.kits?.[i * 4 + j]
    if (kit) return kit
    const inherited = legacy(c, i)
    const defaults = [null, null, null]
    if (inherited) defaults[items[inherited].slot] = inherited
    return defaults
  }
  const rank = (c, i, id) => Math.max(c.ranks?.[id] || 1, legacy(c, i) === id ? 2 : 1)
  function equip(c, i, j, slot, id, all = false) {
    if (!slots[slot] || (id !== null && (items[id]?.slot !== slot || !fits(roster(c, i)[j], id))))
      return 0
    let count = 0
    if (!c.kits) c.kits = {}
    roster(c, i).forEach((kind, n) => {
      if ((!all && n !== j) || (id && !fits(kind, id))) return
      const kit = loadout(c, i, n).slice()
      kit[slot] = id
      c.kits[i * 4 + n] = kit
      count++
    })
    return count
  }
  function spend(c, price, free) {
    if (!free && c.scrap < price) return false
    if (!free) c.scrap -= price
    return true
  }
  function upgrade(c, i, id, free = false) {
    const r = rank(c, i, id)
    if (!items[id] || r >= 3 || !spend(c, r + 1, free)) return false
    if (!c.ranks) c.ranks = {}
    c.ranks[id] = r + 1
    return true
  }
  function route(c, i, n) {
    return c.paths?.[i]?.[n] ?? -1
  }
  function specialize(c, i, n, choice, free = false) {
    const prev = route(c, i, n)
    if (
      !specs[n]?.choices[choice] ||
      (!free && level(c.xp[i]) < specs[n].level) ||
      prev === choice ||
      !spend(c, prev < 0 ? 0 : 1, free)
    )
      return false
    if (!c.paths) c.paths = squads.map(() => [-1, -1])
    c.paths[i][n] = choice
    return true
  }
  function stats(c, i, j, kind, kit = i >= 0 ? loadout(c, i, j) : []) {
    const d = units[kind],
      lv = i < 0 ? 1 : level(c.xp[i])
    const fx = {}
    for (const id of kit) if (fits(kind, id)) fx[id] = items[id].values[rank(c, i, id) - 1]
    const first = route(c, i, 0),
      second = route(c, i, 1)
    if (second === 1) fx.anchor = 25
    const hp = Math.round(
      d.hp * (1 + (fx.plate || 0) / 100 + (first === 1 ? 0.18 : 0)) * (1 - (c.damage[i] || 0) * 0.1)
    )
    return {
      hp,
      fx,
      speed: d.speed * (1 + (fx.drive || 0) / 100 + (second === 0 ? 0.22 : 0)),
      range: d.range * (1 + (fx.scope || 0) / 100 + (second === 1 ? 0.08 : 0)),
      power:
        (1 + bonus(lv) / 100) * (1 + (first === 0 ? 0.12 : 0) + (fx.force || fx.repair || 0) / 100),
      claim: (kind === 'flag' ? 0.6 : 0) + (fx.claim || 0) / 100 + (second === 0 ? 0.2 : 0),
    }
  }
  function warning(c) {
    const list = squads.map((_, i) => roster(c, i))
    const check = (kinds) =>
      kinds.every((k) => units[k].air)
        ? '缺少地面兵，无法占站'
        : !kinds.some((k) => rolesFor(k).includes('对地'))
          ? '缺少对地火力，无法清站'
          : ''
    const all = list.flat()
    const issue = check(all)
    if (issue) return { text: issue, blocked: true }
    const first = check(list.filter((_, i) => i !== c.reserve).flat())
    return {
      text: first
        ? '首发' + first
        : !all.some((k) => units[k].aa)
          ? '全队无法对空，建议编入剪翎'
          : '',
      blocked: false,
    }
  }
  const api = {
    units,
    squads,
    mods,
    roles,
    slots,
    items,
    specs,
    level,
    bonus,
    target,
    fits,
    roster,
    swap,
    loadout,
    rank,
    equip,
    upgrade,
    route,
    specialize,
    stats,
    warning,
    legacy,
  }
  if (typeof module !== 'undefined') module.exports = api
  else root.EmberArsenal = api
})(typeof globalThis === 'undefined' ? this : globalThis)
