// 共享画布界面。平台只负责提供输入、画布、时钟、声音和本地存储。
;(function (root) {
  'use strict'
  const C = typeof module !== 'undefined' ? require('./core.js') : root.EmberCore
  const drawHangar = typeof module !== 'undefined' ? require('./hangar.js') : root.EmberHangar
  const A = typeof module !== 'undefined' ? require('./art.js') : root.EmberArt
  const { gold, cream, blue, red, green, ink, team, TAU } = A
  const muted = '#a5bac0',
    panel = '#111d24',
    steel = '#22343e',
    border = '#41535a',
    shadow = '#061118dd'
  const KEY = 'emberline.v1'
  function game(host) {
    const canvas = host.canvas,
      g = canvas.getContext('2d'),
      create = host.create
    const { poly, rect, line, text, oval, gradient, dash } = A.pen(g),
      sprite = A.atlas(create)
    let W,
      H,
      scale,
      left,
      top,
      rotate = false,
      buttons = [],
      finger = null,
      notice = '',
      until = 0,
      clock = 0,
      acc = 0,
      autosave = 0
    let chart,
      chartKey,
      vista,
      theme,
      land,
      map,
      mode = 'map',
      modal = '',
      paused = false,
      quiet = false,
      storageError = false
    let c = C.campaign(),
      b = null,
      result = null,
      hangar = {},
      cam = { x: 720, y: 400, z: 1 },
      brief = true,
      suspended = null,
      page = 0,
      preview = 1
    const keys = new Set()
    try {
      const data = JSON.parse(host.read(KEY) || 'null')
      if (data && data.version === 1 && Array.isArray(data.c.held)) {
        c = C.restore(data).c
        quiet = data.quiet
        brief = data.brief
        b = data.b
        result = data.result
        if (b) {
          mode = 'battle'
          map = C.field(b.sector)
          cam = data.cam
          paused = true
        } else if (result) mode = 'result'
      }
    } catch (e) {
      storageError = true
    }
    function focusFront() {
      preview = c.sector > 0 ? c.sector : C.sectors.length - 1
      page = C.area(preview)
    }
    focusFront()
    function save() {
      if (suspended) return
      try {
        host.write(KEY, JSON.stringify({ version: 1, c, b, result, quiet, brief, cam }))
        storageError = false
      } catch (e) {
        storageError = true
      }
    }
    function sound(id) {
      if (!quiet && host.sound) host.sound(id)
    }
    function notify(t) {
      notice = t
      until = clock + 2.4
    }
    function resize(w, h, insets = {}) {
      const { l = 0, r = 0, t = 0, b = 0 } = insets
      rotate = w < h
      const width = rotate ? h - t - b : w - l - r,
        height = rotate ? w - l - r : h - t - b
      scale = Math.min(width / 1200, height / 568)
      W = Math.min(width / scale, 1460)
      H = Math.min(height / scale, 786)
      left = (rotate ? t : l) + (width - W * scale) / 2
      top = (rotate ? r : t) + (height - H * scale) / 2
      finger = null
      keys.clear()
    }
    function pos(x, y) {
      if (rotate) [x, y] = [y, canvas.width - x]
      return { x: (x - left) / scale, y: (y - top) / scale }
    }
    const inside = (p, q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h
    function hot(x, y, w, h, fn) {
      buttons.push({ x, y, w, h, fn })
    }
    function box(x, y, w, h, bg = panel, stroke = border, cut = 9) {
      poly(
        [x + cut, y, x + w, y, x + w, y + h - cut, x + w - cut, y + h, x, y + h, x, y + cut],
        bg,
        stroke,
        1.5
      )
    }
    function btn(x, y, w, h, label, fn, color = cream, fill = steel, size = 20) {
      const active = fill === gold || fill === blue
      box(x, y, w, h, fill, active ? fill : color === cream ? border : color + '99', 7)
      if (active) line(x + 7, y + 2, x + w - 1, y + 2, '#fff8db88', 2)
      text(label, x + w / 2, y + h / 2 + 1, size, active ? ink : color, 'center')
      hot(x, y, w, h, fn)
    }
    function bands(x, y, n, color = gold) {
      for (let i = 0; i < n; i++)
        poly([x + 7 * i, y, x + 4 + 7 * i, y, x + 7 * i, y + 10, x - 4 + 7 * i, y + 10], color)
    }
    function title(x, y) {
      poly(
        [
          x,
          y - 18,
          x + 12,
          y - 9,
          x + 20,
          y + 2,
          x + 28,
          y - 9,
          x + 40,
          y - 18,
          x + 34,
          y + 6,
          x + 20,
          y + 20,
          x + 6,
          y + 6,
        ],
        gold
      )
      poly([x + 15, y - 12, x + 20, y - 22, x + 25, y - 12, x + 20, y - 3], cream)
      text('烬线指挥官', x + 56, y, 32)
      text('E M B E R L I N E', x + 237, y + 3, 14, gold)
    }
    function background() {
      rect(0, 0, W, H, gradient(0, H, '#1b2a31', '#0a141b'))
      for (let x = 0; x < W; x += 38) line(x, 0, x, H, '#8dc9e008')
      for (let y = 0; y < H; y += 38) line(0, y, W, y, '#8dc9e008')
    }
    function mute() {
      quiet = !quiet
      save()
      sound('capture')
    }
    // 体验只替换当前运行时引用，战役对象、暂停现场与偏好均原样留在内存。
    function trial(copy = false) {
      if (suspended) return
      suspended = {
        c,
        b,
        mode,
        paused,
        quiet,
        brief,
        cam,
        result,
        hangar,
        page,
        preview,
        acc,
        autosave,
      }
      c = copy === true ? JSON.parse(JSON.stringify(c)) : C.campaign()
      c.sector = preview
      if (!c.roster) c.roster = C.squads.map((s) => s.types.slice())
      c.damage.fill(0)
      brief = false
      hangar = {}
      until = 0
      if (copy !== true) preset(true)
      showMap()
    }
    function returnToCampaign() {
      if (!suspended) return
      ;({ c, b, mode, paused, quiet, brief, cam, result, hangar, page, preview, acc, autosave } =
        suspended)
      suspended = null
      map = b ? C.field(b.sector) : null
      chart = land = null
      modal = ''
      until = 0
      keys.clear()
    }
    function preset(full) {
      c.xp.fill(full ? 21 : 0)
      c.gear.fill(-1)
      c.kits = {}
      c.ranks = {}
      c.paths = C.squads.map(() => (full ? [1, 0] : [-1, -1]))
      if (full) {
        for (const id of Object.keys(C.items)) c.ranks[id] = 3
        c.roster.forEach((s, i) =>
          s.forEach((kind, j) => {
            c.kits[i * 4 + j] = [C.units[kind].heal ? 'repair' : 'force', 'plate', 'drive']
          })
        )
      }
      hangar.item = null
      c.preset = full ? 'full' : 'base'
    }
    function header() {
      const message = mode === 'hangar' && clock < until
      if (suspended) {
        bands(29, 31, 4, blue)
        text('体验模式', 72, 37, 29, blue)
        if (message) {
          const size = Math.min(18, (W - 980) / notice.length)
          text(notice, 211, 38, size, gold)
        } else
          text(
            mode === 'hangar' ? '免费换装 · 不写存档' : '全关任选 · 不写存档',
            216,
            38,
            18,
            muted
          )
        btn(
          W - 754,
          11,
          163,
          52,
          '基础 · 1 级',
          () => preset(false),
          cream,
          c.preset === 'base' ? blue : steel
        )
        btn(
          W - 580,
          11,
          163,
          52,
          '满配 · 8 级',
          () => preset(true),
          cream,
          c.preset === 'full' ? blue : steel
        )
        btn(W - 394, 11, 94, 52, quiet ? '静音' : '音效 开', mute, muted, steel, 18)
        btn(W - 289, 11, 90, 52, '手册', () => (modal = 'help'))
        btn(W - 188, 11, 164, 52, '返回战役', returnToCampaign, gold)
        return
      }
      if (message) text(notice, 23, 38, Math.min(20, 360 / notice.length), gold)
      else title(25, 37)
      btn(393, 10, 157, 54, '体验模式', trial, ink, blue, 23)
      text('第 ' + String(c.round).padStart(2, '0') + ' 轮', W - 630, 38, 18, muted)
      text('接通 ' + (c.held.length - 1) + '/15', W - 544, 38, 18, blue)
      text('零件 ' + c.scrap, W - 433, 38, 18, gold)
      btn(W - 342, 14, 100, 46, quiet ? '静音' : '音效 开', mute, muted)
      btn(W - 231, 14, 96, 46, '手册', () => (modal = 'help'))
      btn(W - 124, 14, 100, 46, '新战役', () => (modal = 'reset'))
    }
    function choose(id) {
      preview = id
      if (suspended || C.open(c, id)) {
        c.sector = id
        save()
      }
    }
    function changePage(i) {
      page = i
      const ids = C.pages[i]
      choose(ids.includes(c.sector) ? c.sector : ids.find((n) => n > 0))
    }
    function mission(s) {
      if (!s.required) return '任意两站'
      return s.required.length === 1
        ? s.required + ' + 任一站'
        : s.required.split('').join(' + ') + ' 两站'
    }
    function showMap() {
      focusFront()
      until = 0
      mode = 'map'
      result = null
      b = null
      paused = false
      modal = ''
      save()
    }
    function begin(id = c.sector, confirmed = false) {
      if (!confirmed && !b && C.warning(c).text) {
        modal = 'warning'
        return
      }
      if (id < 1 || (!suspended && !C.open(c, id) && b?.sector !== id)) return
      c.sector = id
      map = C.field(id)
      land = null
      chart = null
      b = C.start(c)
      mode = 'battle'
      paused = false
      modal = ''
      result = null
      acc = 0
      autosave = 0
      // 新战区要同时看见两翼，首帧按约 550 个世界单位的纵深取景。
      const z = id > 5 ? Math.min(1, ((H - 153) * C.W) / (550 * W)) : 1
      cam = { x: 720, y: 400, z }
      finger = null
      until = 0
      save()
      sound('capture')
    }
    function campaignMap() {
      const right = W - 421,
        y = 79,
        h = H - 99,
        mw = right - 39
      const tab = (mw + 9) / 3,
        mapY = y + 63,
        mh = h - 63
      C.theaters.forEach((name, i) => {
        const n = C.pages[i].filter((id) => id && c.held.includes(id)).length
        const span = String(5 * i + 1).padStart(2, '0') + '–' + String(5 * i + 5).padStart(2, '0')
        btn(
          23 + i * tab,
          y,
          tab - 9,
          52,
          name + '   ' + (suspended ? span : n + ' / 5'),
          () => changePage(i),
          cream,
          page === i ? gold : steel,
          21
        )
      })
      const key = [page, preview, !!suspended, ...c.held].join('-')
      if (!chart || key !== chartKey) {
        chart = A.chart(create, page, preview, suspended ? [] : c.held)
        chartKey = key
      }
      g.drawImage(chart, 23, mapY, mw, mh)
      for (const i of C.pages[page]) {
        const s = C.sectors[i],
          x = 23 + mw * s.pos[0],
          Y = mapY + mh * s.pos[1],
          isOpen = i > 0 && (suspended || C.open(c, i)),
          held = c.held.includes(i),
          active = preview === i
        const col = held ? blue : active ? gold : isOpen ? '#ffda8c' : '#ef8b77'
        if (active) {
          oval(
            x,
            Y,
            40 + Math.sin(clock * 3) * 3,
            40 + Math.sin(clock * 3) * 3,
            gold + '33',
            gold,
            2
          )
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2
            line(
              x + Math.cos(a) * 33,
              Y + Math.sin(a) * 33,
              x + Math.cos(a) * 48,
              Y + Math.sin(a) * 48,
              gold,
              4
            )
          }
        }
        poly(
          [x, Y - 30, x + 26, Y - 15, x + 26, Y + 15, x, Y + 30, x - 26, Y + 15, x - 26, Y - 15],
          ink,
          col,
          3
        )
        if (!isOpen && !held) {
          oval(x, Y - 6, 7, 9, null, col, 3)
          rect(x - 11, Y - 3, 22, 16, col)
          rect(x - 2, Y, 4, 8, ink)
        } else text(i ? String(i).padStart(2, '0') : '港', x, Y + 1, 22, col, 'center')
        box(x - 57, Y + 35, 114, 33, shadow, col, 5)
        text(s.name, x, Y + 52, 19, col, 'center')
        if (i) hot(x - 58, Y - 38, 116, 110, () => choose(i))
      }
      if (!suspended) {
        box(right - 344, H - 62, 305, 37, shadow, border)
        for (const [i, label] of ['己方', '可攻', '封锁'].entries()) {
          rect(right - 323 + i * 96, H - 49, 11, 11, [blue, gold, red][i])
          text(label, right - 303 + i * 96, H - 43, 16, cream)
        }
      }
      const s = C.sectors[preview],
        done = c.sector < 1 && preview === C.sectors.length - 1,
        locked = !suspended && !done && preview !== c.sector
      box(right, y, 397, h)
      if (!vista || theme !== s.theme) {
        theme = s.theme
        vista = A.vista(create, theme)
      }
      const artH = Math.min(232, h - 294)
      g.drawImage(vista, 0, 0, 440, 258, right + 1, y + 1, 395, artH)
      if (!done) {
        box(right + 8, y + artH - 47, 381, 36, shadow, border)
        text(C.counters[preview], right + 198, y + artH - 28, 18, cream, 'center')
      }
      const ty = y + artH + 8
      bands(right + 28, ty - 4, 4)
      text(
        done ? '全线接通' : '任务 ' + String(preview).padStart(2, '0') + '   /   ' + s.zone,
        right + 67,
        ty + 1,
        17,
        gold
      )
      text(done ? '永昼降临' : s.name, right + 24, ty + 44, 34)
      const desc = done ? '十五座中继站重新联网。极光越过峡谷，归港收到了第一束潮汐信号。' : s.text
      for (let i = 0; i < desc.length; i += 19)
        text(
          desc.slice(i, i + 19),
          right + 25,
          ty + 88 + Math.floor(i / 19) * 26,
          18,
          muted,
          'left',
          false
        )
      const status = c.held.includes(preview)
        ? '已接通 · 可在体验模式重玩'
        : page > C.area(c.sector)
          ? '先接通上个战区'
          : page
            ? '先接通前置站，双路会师'
            : '先接通相邻站'
      text(
        done ? '战役完成' : locked ? status : mission(s) + '  /  先满 36 格',
        right + 26,
        H - 157,
        17,
        locked ? gold : blue
      )
      text('后备  ' + C.squads[c.reserve].name, W - 47, H - 157, 16, muted, 'right')
      btn(
        right + 21,
        H - 122,
        123,
        70,
        suspended ? '自由整备' : '机库整备',
        openHangar,
        cream,
        steel,
        21
      )
      btn(
        right + 156,
        H - 122,
        218,
        70,
        done ? '再启战役' : locked ? '返回前线' : suspended ? '立即开战  ▶' : '出 击    ▶',
        () => (done ? (modal = 'reset') : locked ? focusFront() : begin()),
        ink,
        gold,
        25
      )
    }
    function openHangar() {
      mode = 'hangar'
      hangar = {}
      until = 0
    }
    function hangarUI() {
      drawHangar(
        {
          W,
          H,
          box,
          hot,
          btn,
          text,
          rect,
          blue,
          muted,
          red,
          ink,
          gold,
          cream,
          green,
          steel,
          panel,
          border,
          unit: (x, y, k, size) => sprite(g, x, y, k, 0, 0.42, size),
          done(t) {
            if (suspended) c.preset = ''
            save()
            sound('capture')
            notify(t)
          },
          notify,
          back: showMap,
          start: () => {
            if (c.sector < 1) trial(true)
            else begin()
          },
        },
        c,
        hangar,
        !!suspended
      )
    }
    function resultUI() {
      const r = result,
        y = (H - 512) / 2,
        x = (W - 846) / 2,
        col = r.win ? blue : red
      box(x, y, 846, 512, panel, col, 18)
      bands(x + 37, y + 29, 9, col)
      text(C.sectors[r.fought].name + '    /    ' + r.reason, x + 125, y + 35, 18, muted)
      const across = r.win && !suspended && !r.complete && C.area(c.sector) !== C.area(r.fought)
      text(
        suspended
          ? '体验模式  ·  ' + (r.win ? '演练胜利' : '演练失利')
          : r.complete
            ? '永昼降临  ·  全线接通'
            : across
              ? '进军' + C.theaters[C.area(c.sector)]
              : r.win
                ? '中继接通'
                : '中继失守',
        x + 33,
        y + 93,
        37,
        col
      )
      text(r.score.map((v) => Math.round(v)).join('   ∶   '), x + 807, y + 88, 35, cream, 'right')
      text(
        suspended
          ? '临时演练  /  无奖励、无战损，战役存档不变'
          : '零件 +' +
              r.rewards +
              '    /    ' +
              (r.win
                ? '接通 ' +
                  C.sectors[r.fought].name +
                  (across ? '    /    下一站  ' + C.sectors[c.sector].name : '')
                : r.lost
                  ? '撤离 ' + C.sectors[r.lost].name
                  : '前线保持不变'),
        x + 35,
        y + 146,
        19,
        gold
      )
      r.report.forEach(({ gain, dead, promoted, unlocked }, i) => {
        const Y = y + 203 + i * 66
        rect(x + 33, Y - 28, 778, 58, steel)
        sprite(g, x + 73, Y + 17, C.roster(c, i)[0], 0, 0.3)
        text(C.squads[i].name, x + 122, Y, 22)
        text(
          'Lv.' + C.level(c.xp[i]) + (suspended ? '   临时' : '   +' + gain + ' XP'),
          x + 212,
          Y,
          19,
          blue
        )
        const ready = C.specs.some((s, n) => C.level(c.xp[i]) >= s.level && C.route(c, i, n) < 0)
        const tag = unlocked
          ? '专精解锁'
          : ready
            ? '专精可选'
            : promoted
              ? '已升级'
              : C.level(c.xp[i]) === 8
                ? '满级'
                : 3 - (c.xp[i] % 3) + ' XP 升级'
        if (!suspended) text(tag, x + 385, Y, 18, ready ? gold : cream)
        text('损失 ' + dead + ' 台', x + 515, Y, 18, muted)
        text(
          suspended ? '无战损' : '战损 ' + c.damage[i] + ' / 3',
          x + 635,
          Y,
          18,
          c.damage[i] ? red : green
        )
      })
      if (suspended) {
        text('重试会保留本次编成。返回战役时，所有体验设置将被丢弃。', x + 35, y + 391, 17, muted)
        btn(x + 34, y + 425, 213, 58, '返回战役', returnToCampaign, blue)
        btn(x + 262, y + 425, 225, 58, '换关整备', showMap)
        btn(x + 504, y + 425, 307, 58, '立即重试  ▶', () => begin(), ink, gold)
        return
      }
      text(
        r.complete
          ? '三大战区 · 十五站接通。极光穿越铜焰峡谷，照亮归港。'
          : across
            ? '战区已稳固。下一战  ·  ' + C.sectors[c.sector].text
            : '现有 ' + c.scrap + ' 零件 · 机库检修 ◆1，图纸强化 ◆2 / 3，三级和六级首选专精免费。',
        x + 35,
        y + 391,
        17,
        muted
      )
      btn(x + 34, y + 425, 213, 58, '机库整备', () => {
        result = null
        openHangar()
        save()
      })
      btn(x + 262, y + 425, 225, 58, '战区地图', showMap)
      btn(
        x + 504,
        y + 425,
        307,
        58,
        r.complete ? '再启战役' : across ? '进入新战区  ▶' : r.win ? '下一战  ▶' : '立即再战  ▶',
        () => (r.complete ? (modal = 'reset') : across ? showMap() : begin()),
        ink,
        gold
      )
    }
    function camera() {
      const h = H - 153,
        zoom = cam.z === 0 ? Math.min(W / C.W, h / C.H) : cam.z * Math.max(W / C.W, h / C.H)
      const a = Math.min(C.W / 2, W / zoom / 2),
        d = Math.min(C.H / 2, h / zoom / 2)
      cam.x = C.clamp(cam.x, a, C.W - a)
      cam.y = C.clamp(cam.y, d, C.H - d)
      return { z: zoom, x: W / 2 - cam.x * zoom, y: 57 + h / 2 - cam.y * zoom, h }
    }
    function world(p) {
      const v = camera()
      return { x: (p.x - v.x) / v.z, y: (p.y - v.y) / v.z }
    }
    function zoom(change, around) {
      const p = around && world(around)
      cam.z =
        change > 0
          ? cam.z === 0
            ? 1
            : Math.min(2.5, cam.z + 0.3)
          : cam.z <= 1.01
            ? 0
            : cam.z - 0.3
      if (p) {
        const q = world(around)
        cam.x += p.x - q.x
        cam.y += p.y - q.y
      }
      camera()
    }
    function ring(x, y, r, ratio, col, w) {
      g.beginPath()
      g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * ratio)
      g.strokeStyle = col
      g.lineWidth = w
      g.stroke()
    }
    function relay(p) {
      const { x, y, owner, contested, progress, attack } = p,
        col = team[owner] || cream
      oval(x, y, C.RADIUS, C.RADIUS, col + '16', ink + '77', 5)
      ring(x, y, C.RADIUS, 1, contested ? gold : col, 2)
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8
        line(
          x + 85 * Math.cos(a),
          y + 85 * Math.sin(a),
          x + 96 * Math.cos(a),
          y + 96 * Math.sin(a),
          col,
          4
        )
      }
      if (progress) ring(x, y, C.RADIUS - 6, progress / 4, team[attack], 6)
      oval(x, y - 4, 29, 18, ink, col, 3)
      poly([x - 19, y - 5, x - 9, y - 47, x + 8, y - 47, x + 19, y - 5, x, y + 4], steel, ink, 3)
      rect(x - 5, y - 55, 10, 47, ink)
      rect(x - 2, y - 46, 4, 33, col)
      line(x - 18, y - 56, x + 17, y - 56, ink, 10)
      line(x - 16, y - 57, x + 15, y - 57, col, 4)
      oval(x, y - 57, 12 + Math.sin(b.t * 4) * 4, 12 + Math.sin(b.t * 4) * 4, col + '44')
    }
    function combatant(u) {
      const def = C.units[u.kind],
        id = u.group === -1 ? 2 : u.side,
        col = team[id],
        sel = b.selected.includes(u.id)
      const { x, y } = u,
        Y = y - (def.air ? 21 + Math.sin(b.t * 5 + u.id) * 3 : 0)
      const moving = u.moving,
        step = Math.sin(u.step)
      if (moving && !def.air) {
        for (let i = 0; i < 4; i++) {
          const q = (u.step * 4 + i * 10) % 40
          oval(
            x - Math.cos(u.dir) * (q + 13),
            y - Math.sin(u.dir) * (q + 13),
            6 + q / 5,
            4 + q / 8,
            '#f5dcad34'
          )
        }
      }
      oval(x + 7, y + 5, def.air ? 30 : 24, def.air ? 17 : 13, ink + '78')
      if (sel) {
        oval(x, y, 31, 20, blue + '20', ink, 4)
        oval(x, y, 31, 20, null, blue, 2.4)
        for (const k of [-1, 1]) line(x + k * 29, y, x + k * 35, y, cream, 4)
      }
      const machine = u.kind === 'ram' || def.heal
      if (moving && machine)
        for (const k of [-1, 1])
          oval(x + k * 10 + step * 6 * k, Y + 6, 7, 4, ink, metalColor(id), 1.5)
      sprite(g, x, Y + (machine && moving ? Math.abs(step) * 3 : 0), u.kind, id, u.aim, 1.13)
      if (u.shield > 0 || u.guarded > b.t)
        oval(x, Y - 12, 33, 26, null, u.shield > 0 ? blue : gold, 2)
      if (u.marked > b.t) ring(x, Y - 15, 26, 0.83, red, 3)
      if (u.frozen > b.t || u.snared > b.t) oval(x, y, 29, 18, null, '#98cbff', 3)
      if (u.burning > b.t)
        for (let i = 0; i < 3; i++)
          rect(
            x - 13 + i * 9,
            Y - 18 - ((b.t * 30 + 7 * i) % 24),
            5,
            10,
            i === 1 ? gold : '#ff622c'
          )
      if (u.charge >= 240) line(x - 12, Y + 7, x + 12, Y + 7, gold, 3)
      if (u.suppressed > b.t || u.silence > b.t) text('×', x + 23, Y - 24, 22, red)
      if (sel && b.selected.length === 1 && ['guard', 'relay'].includes(u.kind))
        ring(x, y, u.kind === 'guard' ? 115 : 125, 1, gold, 2)
      if (u.flash) oval(x, Y - 16, 19, 14, '#fff0bb77')
      if (u.hp < u.max * 0.4 && !def.heal) {
        for (let i = 0; i < 3; i++) {
          const q = (b.t * 27 + i * 12) % 36
          oval(x - 9 + q * 0.28, Y - 22 - q, 4 + q * 0.21, 5 + q * 0.2, '#1e212599')
        }
      }
      const y0 = Y - (machine ? 56 : 42)
      rect(x - 21, y0 - 2, 42, 8, ink)
      rect(x - 19, y0, (38 * u.hp) / u.max, 4, col)
      if (u.group >= 0) {
        box(x - 36, y0 - 6, 16, 16, ink, sel ? blue : muted, 3)
        text(u.group + 1, x - 28, y0 + 2, 12, cream, 'center')
      } else if (u.side) poly([x - 7, y0 - 10, x + 7, y0 - 10, x, y0 - 4], red, ink, 1)
      if (u.cover)
        poly(
          [x + 23, y0 - 3, x + 34, y0 - 3, x + 33, y0 + 5, x + 29, y0 + 9, x + 24, y0 + 5],
          gold,
          ink,
          1
        )
    }
    function metalColor(id) {
      return team[id] + '77'
    }
    function effects(e) {
      const { kind, x, y, tx, ty } = e,
        k = 1 - e.life / e.max
      if (kind === 'burst') {
        ring(x, y, 5 + (e.radius - 5) * k, 1, gold, 2)
      } else if (kind === 'ping' || kind === 'target') {
        const col = kind === 'ping' ? blue : red
        ring(x, y, 9 + 37 * k, 1, col, 3)
        for (const i of [-1, 1]) line(x + i * 8, y, x + i * 25, y, col, 4)
        line(x, y - 17, x, y + 17, col, 3)
      } else if (kind === 'boom') {
        for (let i = 0; i < 12; i++) {
          const a = i * 2.4 + e.seed,
            d = k * (32 + i * 4)
          const X = x + Math.cos(a) * d,
            Y = y - 17 + Math.sin(a) * d * 0.73 - k * 21
          oval(
            X,
            Y,
            5 + 15 * (1 - k),
            4 + 18 * (1 - k),
            k > 0.55 ? '#302a2b90' : i % 2 ? '#ff7818ce' : '#ffda65e0'
          )
          line(X, Y, X + Math.cos(a) * 14, Y + Math.sin(a) * 14, cream, 1.5)
        }
        oval(x, y - 18, 29 * (1 - k) + 1, 29 * (1 - k) + 1, '#fff7b9cc')
      } else {
        const color =
          kind === 'fire'
            ? '#ff802a'
            : kind === 'heal'
              ? green
              : kind === 'shell'
                ? gold
                : e.side
                  ? red
                  : blue
        const thick = kind === 'shell' ? 5 : 3
        line(x, y - 23, tx, ty - 17, color + '90', thick + 2)
        line(x, y - 23, tx, ty - 17, cream, 1.5)
        oval(tx, ty - 17, thick + 6 * k, thick + 5 * k, color, cream, 2)
        if (kind !== 'heal')
          for (let a = 0; a < 5; a++) {
            const r = a * 2.4
            line(tx, ty - 17, tx + Math.sin(r) * k * 25, ty - 17 + Math.cos(r) * k * 25, gold, 2)
          }
      }
    }
    function battlefield() {
      if (!land) land = A.terrain(create, map, b.sector)
      const v = camera()
      rect(0, 0, W, H, ink)
      g.save()
      g.beginPath()
      g.rect(0, 57, W, v.h)
      g.clip()
      g.translate(v.x, v.y)
      g.scale(v.z, v.z)
      g.drawImage(land, 0, 0)
      for (const p of b.points) relay(p)
      for (const u of b.troops)
        if (u.hp <= 0) {
          oval(u.x, u.y, 31, 18, ink + '66')
          for (let j = 0; j < 7; j++)
            rect(u.x + Math.sin(j * 8 + u.id) * 17, u.y + Math.cos(j * 3) * 10, 9, 6, ink + 'bb')
        }
      for (const u of C.selected(b)) {
        if (b.selected.length === 1) ring(u.x, u.y, u.range, 1, cream + 'aa', 1.5)
        const lock = b.troops.find((t) => t.id === u.lock)
        if (lock) dash(u.x, u.y, lock.x, lock.y, red, 2)
        else if (u.path.length) {
          let a = u
          for (const p of u.path) {
            dash(a.x, a.y, p.x, p.y, blue + 'a6', 1.6)
            a = p
          }
        }
      }
      const live = b.troops.filter((u) => u.hp > 0).sort((a, d) => a.y - d.y)
      for (const u of live) combatant(u)
      for (const e of b.effects) effects(e)
      g.restore()
      for (const p of b.points) {
        const X = p.x * v.z + v.x,
          Y = p.y * v.z + v.y
        if (X < 0 || X > W || Y < 52 || Y > H - 89) continue
        const col = p.contested ? gold : team[p.attack] || team[p.owner] || cream
        const label = p.contested
          ? '争夺'
          : p.progress
            ? ((4 - p.progress) / (p.rate || 1)).toFixed(1) + 's'
            : ['中立', '我方', '敌方'][p.owner + 1]
        const ty = C.clamp(Y - 112 * v.z, 77, H - 118)
        box(X - 49, ty - 16, 98, 32, shadow, col, 5)
        text(p.name + '  ' + label, X, ty + 1, 17, col, 'center')
        hot(X - 49, ty - 16, 98, 32, () => order('行', p))
      }
      if (finger && finger.drag === 'select') {
        const { x, y, last } = finger
        rect(x, y, last.x - x, last.y - y, blue + '27')
        poly([x, y, last.x, y, last.x, last.y, x, last.y], null, blue, 2)
      }
      hud(v, live)
    }
    function mini(v, live) {
      const x = 12,
        y = H - 91,
        w = 151,
        h = 84
      g.drawImage(land, x, y, w, h)
      rect(x, y, w, h, '#07131779')
      for (const p of b.points) {
        const X = x + (p.x * w) / C.W,
          Y = y + (p.y * h) / C.H
        oval(X, Y, 7, 7, team[p.owner] || cream, ink, 1.5)
      }
      for (const u of live)
        rect(
          x + (u.x * w) / C.W - 2,
          y + (u.y * h) / C.H - 2,
          5,
          5,
          team[u.group === -1 ? 2 : u.side]
        )
      const a = Math.min(w / 2, ((W / v.z) * w) / C.W / 2),
        d = Math.min(h / 2, ((v.h / v.z) * h) / C.H / 2)
      const X = x + (cam.x * w) / C.W,
        Y = y + (cam.y * h) / C.H
      poly([X - a, Y - d, X + a, Y - d, X + a, Y + d, X - a, Y + d], null, cream, 1.5)
      hot(x, y, w, h, (p) => {
        cam.x = ((p.x - x) * C.W) / w
        cam.y = ((p.y - y) * C.H) / h
        camera()
      })
    }
    function hud(v, live) {
      rect(0, 0, W, 57, panel)
      rect(0, H - 96, W, 96, panel)
      line(0, 56, W, 56, gold, 2)
      line(0, H - 96, W, H - 96, border, 2)
      if (suspended) btn(10, 6, 124, 45, '退出体验模式', returnToCampaign, blue, steel, 17)
      text(map.land.name, suspended ? 144 : 17, 29, 20, suspended ? blue : cream)
      text(mission(map.land) + ' · 36 格', suspended ? 214 : 121, 30, suspended ? 16 : 17, gold)
      const raid = map.land.raids?.[b.wave]
      if (raid && raid.at - b.t <= 6) {
        box(W - 216, 67, 198, 39, shadow, red)
        const [x, y] = raid.entry
        const direction =
          map.land.raids[b.wave + 1]?.at === raid.at
            ? '多路'
            : x > 1200
              ? '东侧'
              : y < 400
                ? '北侧'
                : '南侧'
        text(
          direction +
            '反攻' +
            (direction === '多路' ? '' : ' ' + raid.route[0]) +
            '  ·  ' +
            Math.ceil(raid.at - b.t) +
            ' 秒',
          W - 117,
          87,
          18,
          cream,
          'center'
        )
      }
      const time = Math.ceil(b.time)
      text(
        Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0'),
        W / 2,
        28,
        29,
        time > 20 ? cream : red,
        'center'
      )
      for (let i = 0; i < 2; i++) {
        const k = i ? 1 : -1,
          X = W / 2 + k * 52
        rect(X, 22, k * 131, 13, border)
        rect(X, 22, (k * 131 * b.score[i]) / C.GOAL, 13, team[i])
        text(Math.floor(b.score[i] + 0.0001), X + k * 158, 29, 24, team[i], 'center')
      }
      b.points.forEach((p, i) => {
        const x = W - 340 + i * 58,
          col = p.contested ? gold : team[p.owner] || cream
        box(x, 8, 50, 41, steel, col)
        text(p.name, x + 25, 29, 22, col, 'center')
        if (p.progress) rect(x, 46, (50 * p.progress) / 4, 4, team[p.attack])
        hot(x, 4, 55, 50, () => {
          cam.x = p.x
          cam.y = p.y
          camera()
        })
      })
      btn(W - 157, 6, 65, 45, quiet ? '静音' : '音效', mute, muted, steel, 17)
      btn(W - 83, 6, 72, 45, '暂停', pause)
      mini(v, live)
      const y = H - 81,
        sel = C.selected(b)
      const sw = (W - 823) / 3
      btn(175, y, 86, 65, '全队', () => select(-1), blue)
      for (let i = 0; i < 3; i++) {
        const x = 272 + i * sw,
          sub = live.filter((u) => u.group === i),
          reserve = b.reserve === i && !b.calls
        const active = sel.some((u) => u.group === i),
          col = reserve ? gold : active ? blue : muted
        box(x, y, sw - 9, 65, active ? '#1e454d' : steel, col, 6)
        text(i + 1 + '  ' + C.squads[i].name, x + (sw - 9) / 2, y + 21, 19, col, 'center')
        const state = reserve ? '后备' : sub.length ? sub.length + ' 台 · ' + sub[0].order : '损毁'
        text(state, x + (sw - 9) / 2, y + 46, 16, cream, 'center')
        hot(x, y, sw - 9, 65, () => select(i))
      }
      const base = W - 550
      btn(base, y, 116, 65, '驻守  S', () => order('守'))
      btn(base + 126, y, 116, 65, '撤退  R', () => order('撤'))
      const wait = Math.ceil(12 - b.t)
      btn(
        base + 252,
        y,
        166,
        65,
        b.calls ? '后备已到' : wait > 0 ? '后备 ' + wait + ' 秒' : '调后备  F',
        call,
        b.calls || wait > 0 ? muted : gold
      )
      btn(W - 122, y, 50, 65, '−', () => zoom(-1), cream, steel, 29)
      btn(W - 63, y, 50, 65, '+', () => zoom(1), cream, steel, 28)
      if (sel.length === 1) {
        const u = sel[0],
          def = C.units[u.kind]
        box(10, 66, 290, 40, shadow, blue)
        text(
          def.name + '   ' + Math.ceil(u.hp) + ' / ' + u.max + '   射程 ' + Math.round(u.range),
          155,
          86,
          17,
          cream,
          'center'
        )
      }
      if (
        brief &&
        b.sector <= 5 &&
        sel.length > 1 &&
        b.t < 7 &&
        b.troops.every((u) => u.group < 0 || u.order === '守')
      ) {
        box(W / 2 - 324, H - 149, 648, 43, shadow, gold)
        text(
          host.touch
            ? '已选全队。点 B 站推进，点敌人集火，拖动画面。'
            : '已选全队。右键 B 站推进，框选分队，点敌人集火。',
          W / 2 - 12,
          H - 127,
          19,
          cream,
          'center'
        )
        text('×', W / 2 + 300, H - 128, 24, gold, 'center')
        hot(W / 2 - 324, H - 149, 648, 43, () => {
          brief = false
          save()
        })
      }
    }
    function select(i, custom = false) {
      let list = b.troops
        .filter((u) => u.hp > 0 && u.group >= 0 && (i < 0 || u.group === i))
        .map((u) => u.id)
      if (custom && b.groups[i])
        list = b.groups[i].filter((id) => b.troops.some((u) => u.id === id && u.hp > 0))
      if (!list.length) return notify('该组暂无可用单位')
      b.selected = list
      sound('tap')
    }
    function call() {
      if (!C.reinforce(b, map, c)) return notify(b.calls ? '后备已在战场' : '后备正在集结')
      notify('后备抵达西侧，已选中')
      sound('capture')
      save()
    }
    function order(action, p, enemy) {
      if (!C.selected(b).length) return notify('先选择作战单位')
      brief = false
      C.command(b, map, action, p, enemy)
      sound('tap')
      // 横屏下边缘据点可能只露出半圈，下令后把战斗区域移入可视范围。
      if (p && b.points.includes(p)) {
        const v = camera(),
          margin = Math.min(125, (v.h / v.z) * 0.4)
        cam.y = C.clamp(cam.y, p.y - v.h / (2 * v.z) + margin, p.y + v.h / (2 * v.z) - margin)
        camera()
      }
      if (action === '守') notify('原地驻守  ·  自动开火')
      if (action === '撤') notify('撤回西侧集结区')
      if (enemy) notify('集火  ·  ' + C.units[enemy.kind].name)
    }
    function pause() {
      if (mode === 'battle') {
        paused = true
        finger = null
        keys.clear()
        save()
      }
    }
    function resume() {
      paused = false
      modal = ''
      acc = 0
    }
    function overlay() {
      rect(0, 0, W, H, '#020910b8')
      buttons = []
      if (modal === 'help') {
        const x = W / 2 - 464,
          y = (H - 532) / 2
        box(x, y, 928, 532, panel, gold)
        text('前线手册', x + 34, y + 44, 31, gold)
        const rows = [
          ['战役', '三个战区共十五站。接通整区后进军下一区，体验模式不存档。'],
          ['传输', '地面兵入圈基础 4 秒夺站。双方在场时暂停占领，该站停止计分。'],
          ['胜负', '两站每秒 1 格，三站 2 格，须含指定站。先满 36 格或到时领先胜。'],
          ['选择', '点己方或底部组别，左键拖框。Ctrl / ⌘ + 数字编队，数字 1–9 召回。'],
          ['指挥', '点地或右键移动，点敌集火。S 驻守，R 停火撤退，F 调入一次后备。'],
          ['镜头', '触屏拖动、中键拖动或方向键平移。滚轮或 ± 缩放，点小地图定位。'],
          ['兵种', '剪翎打空地，追隼只对空，缝针抢修。空中越障，无法占站。'],
          ['掩护', '黄黑条带附近的小盾表示减伤 30%。青色为己方，绿色友军自行守西站。'],
          ['整备', '点机位换兵装三槽。每 3 XP 升级，上限八级。三级、六级选专精。'],
        ]
        rows.forEach(([title, desc], i) => {
          text(title, x + 34, y + 99 + 41 * i, 19, blue)
          text(desc, x + 118, y + 99 + 41 * i, 19, cream, 'left', false)
        })
        btn(x + 695, y + 462, 198, 50, '返回', () => (modal = ''), ink, gold)
      } else if (modal === 'warning') {
        const issue = C.warning(c),
          x = W / 2 - 298,
          y = H / 2 - 130
        box(x, y, 596, 260, panel, gold)
        text('编队预警', x + 32, y + 46, 29, gold)
        text(issue.text, x + 32, y + 99, 22)
        text('地面占站 · 剪翎可打空地 · 飞行器无法占站', x + 32, y + 135, 18, muted)
        btn(
          x + 28,
          y + 175,
          256,
          59,
          '调整编队',
          () => {
            modal = ''
            result = null
            openHangar()
            save()
          },
          ink,
          blue
        )
        btn(x + 306, y + 175, 256, 59, issue.blocked ? '返回' : '仍然出击', () => {
          modal = ''
          if (!issue.blocked) begin(c.sector, true)
        })
      } else if (modal) {
        const reset = modal === 'reset',
          x = W / 2 - 290,
          y = H / 2 - 129
        box(x, y, 580, 258, panel, gold)
        text(reset ? '重新开始战役？' : '撤离当前战场？', x + 34, y + 50, 29)
        text(
          reset
            ? '清除本地战役进度，回到归港。'
            : suspended
              ? '结束本次体验，不影响战役。'
              : '本场按失败结算，可能损失前线。',
          x + 34,
          y + 105,
          20,
          muted
        )
        btn(x + 35, y + 160, 240, 61, '取消', () => (modal = ''))
        btn(
          x + 303,
          y + 160,
          240,
          61,
          '确认',
          () => {
            modal = ''
            if (reset) {
              c = C.campaign()
              brief = true
              showMap()
            } else {
              b.result = 'loss'
              b.reason = '主动撤离'
              finish()
            }
          },
          ink,
          gold
        )
      } else {
        const x = W / 2 - 272,
          y = H / 2 - 211
        box(x, y, 544, 422, panel, blue)
        text(suspended ? '体验模式  ·  暂停' : '战术暂停', W / 2, y + 56, 33, cream, 'center')
        text(
          suspended
            ? '临时演练 · 不保存战果'
            : storageError
              ? '无法写入本地存档'
              : '战况已保存在本机',
          W / 2,
          y + 90,
          18,
          muted,
          'center'
        )
        text(C.counters[b.sector], W / 2, y + 119, 16, gold, 'center')
        btn(x + 34, y + 138, 476, 66, '继续战斗', resume, ink, gold, 23)
        btn(x + 34, y + 220, 232, 62, '重玩本场', () => begin())
        btn(x + 278, y + 220, 232, 62, '前线手册', () => (modal = 'help'))
        btn(
          x + 34,
          y + 299,
          232,
          62,
          suspended ? '换关整备' : '体验模式',
          suspended ? showMap : trial,
          blue
        )
        if (suspended) btn(x + 34, y + 370, 476, 45, '返回战役', returnToCampaign, gold)
        else btn(x + 34, y + 370, 476, 45, quiet ? '开启音效' : '静音', mute, muted)
        btn(x + 278, y + 299, 232, 62, '撤离结算', () => (modal = 'leave'), red)
      }
    }
    function finish() {
      result = suspended ? C.outcome(b) : C.settle(c, b)
      focusFront()
      b = null
      land = null
      mode = 'result'
      paused = false
      brief = false
      finger = null
      keys.clear()
      until = 0
      save()
      sound(result.win ? 'capture' : 'boom')
    }
    function render() {
      if (!W) return
      buttons = []
      g.save()
      rect(0, 0, canvas.width, canvas.height, ink)
      if (rotate) {
        g.translate(canvas.width, 0)
        g.rotate(Math.PI / 2)
      }
      g.translate(left, top)
      g.scale(scale, scale)
      g.beginPath()
      g.rect(0, 0, W, H)
      g.clip()
      if (mode === 'battle') battlefield()
      else {
        background()
        if (mode === 'result') resultUI()
        else {
          header()
          if (mode === 'map') campaignMap()
          else hangarUI()
        }
      }
      if (paused || modal) overlay()
      if ((clock < until && mode !== 'hangar' && !modal && !paused) || storageError) {
        const msg = storageError ? '本地保存失败，请检查存储空间' : notice
        const w = Math.max(306, msg.length * 21 + 60)
        const y = mode === 'hangar' ? 14 : 78
        box(W / 2 - w / 2, y, w, 47, ink, gold)
        text(msg, W / 2, y + 24, 19, gold, 'center')
      }
      g.restore()
    }
    function frame(seconds) {
      const dt = Math.min(Math.max(0, seconds), 0.25)
      clock += dt
      if (mode === 'battle' && !paused && !modal) {
        acc += dt
        autosave += dt
        const speed = (dt * 640) / camera().z
        cam.x += (keys.has('ArrowRight') - keys.has('ArrowLeft')) * speed
        cam.y += (keys.has('ArrowDown') - keys.has('ArrowUp')) * speed
        while (b && acc >= C.DT - 1e-8) {
          C.tick(b, map, c, sound)
          acc -= C.DT
          if (b.result) finish()
        }
        if (autosave > 3) {
          save()
          autosave = 0
        }
      }
      render()
    }
    function down(x, y, button = 0, touch = false, shift = false) {
      const p = pos(x, y),
        hit = buttons
          .slice()
          .reverse()
          .find((q) => inside(p, q))
      finger = {
        ...p,
        last: p,
        button,
        touch,
        shift,
        hit,
        drag: '',
        blocked: !!hit || !!modal || paused || mode !== 'battle' || p.y < 57 || p.y > H - 96,
      }
    }
    function move(x, y) {
      if (!finger) return
      const p = pos(x, y),
        f = finger
      if (!f.drag && C.distance(f, p) > (f.touch ? 12 : 6))
        f.drag = f.blocked ? 'skip' : f.touch || f.button !== 0 ? 'pan' : 'select'
      if (f.drag === 'pan') {
        const z = camera().z
        cam.x += (f.last.x - p.x) / z
        cam.y += (f.last.y - p.y) / z
        camera()
      }
      f.last = p
    }
    function up(x, y) {
      if (!finger) return
      move(x, y)
      const f = finger,
        p = f.last
      finger = null
      if (f.hit && !f.drag && inside(p, f.hit)) {
        f.hit.fn(p)
        render()
        return
      }
      if (!b || f.blocked || paused || modal || f.drag === 'pan' || f.drag === 'skip') return
      const dst = world(p)
      if (f.drag === 'select') {
        const a = world(f)
        const ids = b.troops
          .filter(
            (u) =>
              u.hp > 0 &&
              u.group >= 0 &&
              (u.x - a.x) * (u.x - dst.x) <= 0 &&
              (u.y - a.y) * (u.y - dst.y) <= 0
          )
          .map((u) => u.id)
        if (ids.length) {
          b.selected = f.shift ? Array.from(new Set([...b.selected, ...ids])) : ids
          sound('tap')
        }
        return
      }
      const radius = (f.touch ? 31 : 22) / camera().z
      const d = (u) => Math.hypot(u.x - dst.x, u.y - (C.units[u.kind].air ? 35 : 13) - dst.y)
      const unit = b.troops
        .filter(
          (u) => u.hp > 0 && u.group !== -1 && d(u) < radius + 6 && (f.button !== 2 || u.side)
        )
        .sort((a, v) => d(a) - d(v))[0]
      if (unit && unit.group >= 0) {
        b.selected = f.shift ? Array.from(new Set([...b.selected, unit.id])) : [unit.id]
        sound('tap')
      } else if (unit) order('攻', unit, unit)
      else if (dst.x >= 0 && dst.y >= 0 && dst.x < C.W && dst.y < C.H) {
        const point = b.points.find(
          (q) => C.distance(q, dst) < 49 || Math.hypot(q.x - dst.x, q.y - 112 - dst.y) < 36
        )
        order('行', point || dst)
      }
    }
    function key(k, ctrl = false, release = false) {
      if (release) {
        keys.delete(k)
        return
      }
      if (modal) {
        if (k === 'Escape') modal = ''
        return
      }
      if (!b) return
      if (k === 'Escape' || k === ' ') {
        if (paused) resume()
        else pause()
        return
      }
      if (paused) return
      keys.add(k)
      if (/^[1-9]$/.test(k)) {
        if (ctrl) {
          b.groups[k - 1] = C.selected(b).map((u) => u.id)
          notify('编队 ' + k + ' 已保存')
        } else select(k - 1, true)
      }
      if (k === 'a') select(-1)
      if (k === 's') order('守')
      if (k === 'r') order('撤')
      if (k === 'f') call()
      if (k === '=' || k === '+') zoom(1)
      if (k === '-') zoom(-1)
    }
    return {
      frame,
      resize,
      down,
      up,
      move,
      key,
      hide() {
        if (!paused) pause()
      },
      cancel() {
        finger = null
      },
      wheel(x, y, d) {
        if (b && !paused && !modal) zoom(d, pos(x, y))
      },
    }
  }
  if (typeof module !== 'undefined') module.exports = game
  else root.EmberGame = game
})(typeof globalThis === 'undefined' ? this : globalThis)
