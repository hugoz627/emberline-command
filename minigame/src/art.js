// 所有地貌、装甲和地图都在本地画布上绘制。静态图层只在切换区域时重建。
;(function (root) {
  'use strict'
  const C = typeof module !== 'undefined' ? require('./core.js') : root.EmberCore
  const TAU = Math.PI * 2
  const ink = '#0a161d',
    cream = '#f7eacd',
    gold = '#ffb84c',
    blue = '#52ebef',
    red = '#ff6656',
    green = '#a2ed97'
  const team = [blue, red, green]
  function random(seed) {
    return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  }
  function pen(g) {
    function rect(x, y, w, h, c) {
      g.fillStyle = c
      g.fillRect(x, y, w, h)
    }
    function line(x, y, X, Y, c, w = 1) {
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(X, Y)
      g.strokeStyle = c
      g.lineWidth = w
      g.stroke()
    }
    function poly(p, c, s, w = 1, close = true) {
      g.beginPath()
      g.moveTo(p[0], p[1])
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1])
      if (close) g.closePath()
      if (c) {
        g.fillStyle = c
        g.fill()
      }
      if (s) {
        g.strokeStyle = s
        g.lineWidth = w
        g.stroke()
      }
    }
    function oval(x, y, r, h, c, s, w = 1) {
      g.save()
      g.translate(x, y)
      g.scale(1, h / r)
      g.beginPath()
      g.arc(0, 0, r, 0, TAU)
      if (c) {
        g.fillStyle = c
        g.fill()
      }
      if (s) {
        g.strokeStyle = s
        g.lineWidth = w
        g.stroke()
      }
      g.restore()
    }
    function gradient(y, Y, ...colors) {
      const gr = g.createLinearGradient(0, y, 0, Y)
      colors.forEach((c, i) => gr.addColorStop(i / (colors.length - 1), c))
      return gr
    }
    function text(t, x, y, size, c = cream, align = 'left', bold = true) {
      g.fillStyle = c
      g.font = (bold ? 'bold ' : '') + size + 'px "PingFang SC", "Microsoft YaHei", sans-serif'
      g.textAlign = align
      g.textBaseline = 'middle'
      g.fillText(String(t), x, y)
    }
    function dash(x, y, X, Y, c, w = 2, gap = 9) {
      const d = Math.hypot(X - x, Y - y)
      for (let a = 0; a < d; a += gap * 2)
        line(
          x + ((X - x) * a) / d,
          y + ((Y - y) * a) / d,
          x + ((X - x) * Math.min(d, a + gap)) / d,
          y + ((Y - y) * Math.min(d, a + gap)) / d,
          c,
          w
        )
    }
    return { rect, line, poly, oval, gradient, text, dash }
  }
  const metal = ['#77878a', '#35434d', '#182632', '#a8b6b4'],
    dark = ['#435464', '#25313d', '#101c26', '#7c8887']
  const armor = [
    ['#77bdbc', '#2d686e', '#1a4254', '#c3f4df'],
    ['#df6246', '#923c36', '#502934', '#ffb088'],
    ['#afcc75', '#68865a', '#2a5350', '#ddf6b9'],
  ]
  const porcelain = ['#e7dfbf', '#949991', '#455263', '#fff4d7']
  const stripe = ['#f9ad40', '#b55b27', '#633021', '#ffda73']
  // 朝向按十六个角度绘制。用凸多边形的顶面和向阳、背光侧面表现高度。
  function model(g, kind, side, dir, phase = 0) {
    const { poly, line, oval } = pen(g),
      cs = Math.cos(dir),
      sn = Math.sin(dir),
      paint = armor[side],
      light = team[side]
    const point = (x, y, z) => [x * cs - y * sn, (x * sn + y * cs) * 0.72 - z]
    function rod(x, y, z, X, Y, Z, c, w = 1) {
      line(...point(x, y, z), ...point(X, Y, Z), c, w)
    }
    function prism(coords, z, h, p = metal) {
      const roof = coords.map(([x, y]) => point(x, y, z + h))
      for (let i = 0; i < roof.length; i++) {
        const a = roof[i],
          b = roof[(i + 1) % roof.length]
        if (b[0] > a[0]) continue
        poly([...a, ...b, b[0], b[1] + h, a[0], a[1] + h], b[1] > a[1] ? p[2] : p[1], ink, 1.1)
      }
      poly([].concat(...roof), p[0], ink, 1)
      for (let i = 0; i < roof.length; i++) {
        const a = roof[i],
          b = roof[(i + 1) % roof.length]
        if (b[0] > a[0]) line(...a, ...b, p[3], 1)
      }
    }
    function box(x, y, z, w, d, h, p = metal, q = 1) {
      const l = x - w / 2,
        r = x + w / 2,
        t = y - d / 2,
        b = y + d / 2
      prism(
        [
          [l + q, t],
          [r - q, t],
          [r, t + q],
          [r, b - q],
          [r - q, b],
          [l + q, b],
          [l, b - q],
          [l, t + q],
        ],
        z,
        h,
        p
      )
    }
    function barrel(y, z, r, w = 3) {
      box(r / 2 + 3, y, z, r, w, 3, dark, 0)
      box(r + 2, y, z - 0.4, 6, w + 1, 4, metal)
      rod(4, y, z + 3.4, r - 2, y, z + 3.4, '#bcd4c9', 0.9)
    }
    const sides = cs > 0 ? [-1, 1] : [1, -1]
    if (kind === 'ram' || kind === 'medic') {
      const healer = kind === 'medic'
      for (const k of sides) {
        const x = k * phase * 4
        box(x, k * 9, 0, 15, 8, 5, dark, 2)
        box(x + 2, k * 9, 4, 12, 8, 4, paint)
        box(x - 2, k * 8, 8, 7, 6, 8, metal)
        box(x + 3, k * 9, 9, 5, 7, 6, porcelain)
        rod(x - 4, k * 11, 6, -4, k * 9, 19, ink, 3)
        rod(x - 4, k * 11, 6, -4, k * 9, 19, metal[0], 1)
      }
      box(0, 0, 14, 14, 16, 6, dark)
      box(0, 0, 19, 18, 19, 10, paint, 4)
      box(-8, 0, 21, 7, 16, 10, dark)
      for (let j = -5; j < 6; j += 3) rod(-10, j, 31, -6, j, 31, metal[0], 1)
      for (const k of sides) {
        box(5, k * 14, 15, 16, 7, 6, dark)
        if (!healer) barrel(k * 14, 16, 19, 4)
        box(0, k * 14, 21, 15, 9, 9, healer ? porcelain : paint, 2)
        box(2, k * 14, 30, 4, 8, 1, healer ? armor[2] : stripe, 0)
        box(-6, k * 7, 29, 4, 4, 4, dark)
      }
      box(5, 0, 28, 10, 12, 6, healer ? paint : porcelain, 2)
      box(10, 0, 28, 3, 10, 4, dark)
      rod(12, -4, 30, 12, 4, 30, light, 2.8)
      rod(-7, -6, 29, -9, -6, 43, ink, 1.5)
      rod(-9, -6, 41, -9, -6, 44, light, 1.5)
      if (healer) {
        box(-2, 0, 34, 12, 12, 1, dark)
        rod(-6, 0, 36, 2, 0, 36, green, 3)
        rod(-2, -4, 36, -2, 4, 36, green, 3)
      }
    } else if (kind === 'wing') {
      for (const k of sides) {
        const p = [
          [-19, 7],
          [6, 5],
          [-8, 27],
          [-22, 30],
        ].map(([x, y]) => [x, y * k])
        prism(k === 1 ? p : p.reverse(), 8, 4, paint)
        box(-9, k * 18, 10, 20, 7, 5, dark)
        box(-5, k * 18, 14, 8, 7, 2, porcelain)
        rod(-19, k * 18, 12, -25 - phase * 3, k * 18, 12, light, 4)
        barrel(k * 7, 8, 15)
      }
      prism(
        [
          [-22, -6],
          [7, -8],
          [25, -2],
          [25, 2],
          [7, 8],
          [-22, 6],
        ],
        9,
        6,
        paint
      )
      box(8, 0, 15, 16, 9, 5, dark, 3)
      rod(5, -2, 20, 12, -2, 20, light, 2)
      box(-11, 0, 15, 8, 10, 4, stripe)
    } else if (['falcon', 'bomb', 'tender'].includes(kind)) {
      for (const k of sides) {
        const wing = (
          kind === 'falcon'
            ? [
                [-25, 5],
                [4, 4],
                [13, 25],
                [-5, 19],
              ]
            : kind === 'bomb'
              ? [
                  [-16, 4],
                  [9, 5],
                  [4, 31],
                  [-13, 31],
                ]
              : [
                  [-10, 4],
                  [10, 4],
                  [12, 23],
                  [-12, 23],
                ]
        ).map(([x, y]) => [x, y * k])
        prism(k === 1 ? wing : wing.reverse(), 7, 5, paint)
        if (kind === 'tender') {
          oval(...point(0, k * 22, 13), 12, 8, dark[2], porcelain[0], 3)
          oval(...point(0, k * 22, 13), 7, 4, paint[1], light, 2)
        } else if (kind === 'bomb') {
          for (const j of [14, 23]) {
            box(-1, k * j, 11, 22, 7, 6, dark, 3)
            box(7, k * j, 15, 5, 6, 3, stripe)
          }
        } else {
          barrel(k * 7, 10, 26, 2)
          rod(-21, k * 6, 10, -32, k * 8, 10, light, 4)
        }
      }
      if (kind === 'falcon') {
        prism(
          [
            [-24, -7],
            [5, -7],
            [34, 0],
            [5, 7],
            [-24, 7],
            [-15, 0],
          ],
          11,
          7,
          paint
        )
        box(3, 0, 18, 21, 7, 4, porcelain, 3)
      } else {
        box(0, 0, 8, kind === 'bomb' ? 45 : 32, 20, 11, paint, 6)
        box(12, 0, 19, 8, 14, 4, dark)
        rod(16, -5, 23, 16, 5, 23, light, 2)
        box(-5, 0, 19, 16, 15, 4, porcelain)
        if (kind === 'tender') {
          rod(-11, 0, 24, 1, 0, 24, green, 4)
          rod(-5, -6, 24, -5, 6, 24, green, 4)
        } else for (const y of [-4, 0, 4]) rod(-11, y, 24, 0, y, 24, ink, 2)
      }
    } else if (!['lynx', 'kite', 'pike'].includes(kind)) {
      const tracked = ['guard', 'ember', 'mortar', 'relay'].includes(kind)
      for (const k of sides) {
        if (tracked) {
          box(0, k * 14, 0, 38, 10, 9, dark, 3)
          for (let x = -13; x < 17; x += 6) rod(x, k * 10, 9, x, k * 18, 9, metal[0], 2)
        } else for (const x of [-12, 12]) box(x, k * 11, 0, 11, 8, 11, dark, 2)
      }
      box(0, 0, 6, 35, 24, 8, paint, 4)
      box(10, 0, 14, 11, 18, 5, dark, 2)
      rod(16, -6, 17, 16, 6, 17, light, 2)
      if (kind === 'guard') {
        for (const k of sides) {
          box(16, k * 12, 3, 7, 24, 27, paint, 2)
          box(16, k * 12, 30, 8, 23, 3, porcelain)
          rod(20, k * 2, 24, 20, k * 21, 24, light, 3)
          barrel(k * 4, 20, 25)
        }
        box(-6, 0, 14, 19, 21, 12, metal, 4)
      } else if (kind === 'dash') {
        for (const k of sides) {
          box(-9, k * 13, 10, 24, 6, 6, stripe)
          rod(-21, k * 13, 13, -31, k * 13, 13, light, 3)
        }
        prism(
          [
            [6, -19],
            [36, 0],
            [6, 19],
            [16, 0],
          ],
          9,
          8,
          porcelain
        )
        box(-3, 0, 14, 16, 13, 10, paint, 4)
      } else if (kind === 'ember') {
        for (const k of sides) {
          box(-7, k * 10, 14, 24, 10, 13, stripe, 4)
          box(-7, k * 10, 27, 6, 10, 1, metal)
        }
        barrel(0, 20, 23, 8)
        box(25, 0, 18, 8, 12, 9, dark)
        rod(29, -4, 22, 29, 4, 22, '#ff802a', 4)
      } else if (kind === 'rail') {
        for (const k of sides) {
          rod(-7, k * 7, 14, -20, k * 23, 1, metal[2], 5)
          rod(-7, k * 7, 15, -20, k * 23, 2, porcelain[0], 2)
          barrel(k * 3, 22, 36, 2)
        }
        box(-6, 0, 14, 22, 14, 12, paint, 3)
        rod(3, 0, 26, 34, 0, 26, light, 2)
      } else if (kind === 'mortar') {
        box(-3, 0, 14, 24, 25, 8, metal, 4)
        rod(-4, 0, 20, 5, 0, 37, ink, 18)
        rod(-4, 0, 20, 5, 0, 37, paint[0], 14)
        oval(...point(5, 0, 37), 10, 6, ink, gold, 3)
      } else if (kind === 'mark') {
        rod(-5, 0, 14, -5, 0, 34, metal[2], 6)
        oval(...point(-5, 0, 34), 17, 10, porcelain[1], paint[0], 4)
        oval(...point(-5, 0, 35), 8, 5, ink, light, 2)
        rod(-5, 0, 35, 8, 0, 44, gold, 3)
      } else if (kind === 'frost') {
        for (const k of sides) {
          box(-3, k * 9, 14, 8, 6, 21, dark)
          for (const z of [24, 30, 36]) box(-3, k * 9, z, 16, 10, 2, porcelain)
          rod(-3, k * 9, 38, -3, k * 9, 44, light, 3)
        }
        barrel(0, 17, 21)
      } else if (kind === 'flag') {
        rod(-8, 0, 15, -8, 0, 45, ink, 4)
        poly([...point(-8, 0, 45), ...point(19, 0, 40), ...point(-8, 0, 30)], light, ink, 2)
        box(-8, 0, 14, 14, 17, 10, porcelain)
        barrel(-8, 16, 16)
      } else if (kind === 'relay') {
        for (const k of sides) {
          box(-5, k * 11, 11, 29, 14, 13, paint)
          for (const x of [-14, -5, 4]) box(x, k * 11, 24, 6, 11, 5, stripe)
        }
        barrel(0, 20, 18)
      }
    } else {
      const heavy = kind === 'pike',
        aa = kind === 'kite',
        len = heavy ? 39 : 32
      for (const k of sides) {
        if (heavy) {
          box(0, k * 12, 0, len, 9, 8, dark, 3)
          for (let j = -16; j < 19; j += 5) rod(j, k * 9, 8, j, k * 16, 8, metal[0], 1.5)
        } else for (const i of [-1, 1]) box(i * 10, k * 11, 0, 11, 8, 9, dark, 2)
      }
      box(0, 0, 5, len, 21, 7, paint, 4)
      for (const k of sides) {
        box(-1, k * 11, 9, len - 6, 5, 4, paint)
        box(7, k * 11, 13, 4, 5, 1, porcelain, 0)
        rod(len / 2, k * 5 - 2, 9, len / 2, k * 5 + 2, 9, light, 2)
      }
      if (heavy || aa) {
        for (const k of aa ? [-1, 1] : [0]) barrel(k * 6, 16, heavy ? 35 : 25, heavy ? 5 : 3)
        box(-4, 0, 13, 21, aa ? 13 : 19, 8, aa ? porcelain : paint, 3)
        box(-9, 0, 21, 5, 12, 1, stripe)
        box(-1, 0, 21, 8, 8, 2, dark)
        rod(3, -3, 23, 3, 3, 23, light, 2)
        if (aa)
          for (const k of sides) {
            box(-4, k * 10, 14, 14, 6, 9, paint)
            rod(-10, k * 10, 23, -12, k * 10, 33, ink, 1.5)
          }
      } else {
        box(1, 0, 12, 14, 15, 6, dark, 3)
        box(-2, 0, 17, 8, 13, 2, paint)
        rod(7, -5, 17, 7, 5, 17, light, 2)
        barrel(-8, 14, 18, 2)
        rod(-11, 5, 12, -15, 5, 27, ink, 1.3)
      }
    }
  }
  function atlas(create) {
    // 各阵营独立图集，按需绘制行，避免超高画布和首次打开批量构建。
    const kinds = Object.keys(C.units),
      sheets = [],
      ready = new Set()
    return (g, x, y, kind, side, angle, s = 1) => {
      // 绿色友军只使用头两行。旧档带来更多种类时再分配完整图集。
      const rows = side === 2 && kinds.indexOf(kind) < 2 ? 2 : kinds.length
      if (!sheets[side] || sheets[side].height < rows * 96) {
        sheets[side] = create(16 * 96, rows * 96)
        for (let n = 0; n < kinds.length; n++) ready.delete(side * kinds.length + n)
      }
      const sheet = sheets[side],
        row = kinds.indexOf(kind),
        key = side * kinds.length + row
      if (!ready.has(key)) {
        const ctx = sheet.getContext('2d')
        for (let i = 0; i < 16; i++) {
          ctx.save()
          ctx.translate(i * 96 + 48, row * 96 + 65)
          ctx.scale(1.14, 1.14)
          model(ctx, kind, side, (i * TAU) / 16)
          ctx.restore()
        }
        ready.add(key)
      }
      const col = (Math.round((angle * 16) / TAU) + 16) % 16
      g.drawImage(sheet, col * 96, row * 96, 96, 96, x - s * 48, y - s * 65, 96 * s, 96 * s)
    }
  }
  const palettes = [
    [
      '#a66c49',
      '#bd885c',
      '#d3a26e',
      '#805440',
      '#674233',
      '#e8b17c',
      '#976346',
      '#413539',
      '#835640',
      '#ffcb75',
    ],
    [
      '#557183',
      '#778c95',
      '#97a9a8',
      '#445b70',
      '#344156',
      '#c9d3c7',
      '#697886',
      '#253440',
      '#405166',
      '#9ffcff',
    ],
    [
      '#645453',
      '#897466',
      '#a08c77',
      '#544646',
      '#423f42',
      '#d6b58e',
      '#6e5c55',
      '#262832',
      '#564d4d',
      '#ff9b58',
    ],
    [
      '#783e37',
      '#aa5540',
      '#ce7849',
      '#643135',
      '#502b34',
      '#ffcb85',
      '#925142',
      '#291e30',
      '#66343c',
      '#ffc573',
    ],
    [
      '#254156',
      '#377780',
      '#629ea3',
      '#1d3454',
      '#26355a',
      '#b5fbe5',
      '#456988',
      '#101e36',
      '#34455e',
      '#88ffe6',
    ],
  ]
  function terrain(create, map, id) {
    const { W, H } = C,
      canvas = create(W, H),
      g = canvas.getContext('2d')
    const { rect, poly, line, oval, dash, gradient, text } = pen(g)
    const rand = random(id * 7891),
      pick = (n) => Math.floor(rand() * n)
    const [soil, dust, sand, shade, clay, rim, rock, black, wall, spark] = palettes[map.land.theme]
    rect(0, 0, W, H, gradient(0, H, soil, dust, soil))
    function blob(x, y, r, c) {
      const pts = []
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10,
          k = r * (0.55 + rand() * 0.45)
        pts.push(x + k * Math.cos(a), y + k * Math.sin(a) * 0.48)
      }
      poly(pts, c)
    }
    for (let i = 0; i < 620; i++)
      blob(pick(W), pick(H), 22 + pick(155), [soil, dust, sand, shade][pick(4)] + '47')
    for (let i = 0; i < 130; i++) {
      let x = pick(W),
        y = pick(H)
      for (let j = 0; j < 6; j++) {
        const X = x + 6 + pick(18),
          Y = y + pick(23) - 11
        line(x, y, X, Y, clay + '70', 1)
        line(x, y + 1, X, Y + 1, rim + '55', 1)
        x = X
        y = Y
      }
    }
    // 断层火脉与海冰裂纹留在地表下层，避免混淆实际阻挡。
    if (map.land.theme >= 3) {
      const ice = map.land.theme === 4
      for (let i = 0; i < 16; i++) {
        let x = pick(W),
          y = pick(H)
        for (let j = 0; j < 9; j++) {
          const X = x + pick(86) - 43,
            Y = y + pick(85)
          line(x, y, X, Y, black + '55', ice ? 5 : 13)
          line(x, y, X, Y, ice ? '#93ffd276' : '#ff995f99', ice ? 2 : 4)
          if (ice) line(x, y, x + 52, y + 12, rim + '55')
          else oval(x, y, 7, 4, spark + '80')
          x = X
          y = Y
        }
      }
    }
    const route = [[0, 402], ...map.land.points, [W, 400]]
    for (let i = 1; i < route.length; i++) {
      const [x, y] = route[i - 1],
        [X, Y] = route[i]
      g.save()
      g.translate(x, y)
      g.rotate(Math.atan2(Y - y, X - x))
      const len = Math.hypot(X - x, Y - y)
      rect(0, -51, len, 102, shade + '70')
      rect(0, -43, len, 86, rock + 'c0')
      rect(0, -37, len, 74, black + '40')
      for (const k of [-1, 1]) {
        line(0, k * 37, len, k * 37, rim + '99', 2)
        dash(0, k * 32, len, k * 32, rim + 'a8', 2, 13)
        for (let n = 0; n < len; n += 6) rect(n, k * 17, 3, 9, black + '34')
      }
      for (let n = 0; n < len; n += 47) line(n, -36, n, 36, black + '4a', 2)
      g.restore()
    }
    for (let i = 0; i < 24500; i++) {
      const x = pick(W),
        y = pick(H)
      rect(x, y, 1 + pick(5), 1 + pick(2), [rim + '66', clay + '60', ink + '34'][pick(3)])
    }
    function boulder(x, y, r) {
      oval(x + 2, y + 1, r * 1.4, r * 0.54, ink + '4c')
      poly(
        [
          x - r,
          y,
          x - r * 0.7,
          y - r * 0.7,
          x,
          y - r,
          x + r * 0.8,
          y - r * 0.6,
          x + r,
          y,
          x,
          y + r * 0.3,
        ],
        clay
      )
      poly(
        [
          x - r,
          y,
          x - r * 0.7,
          y - r * 0.7,
          x,
          y - r,
          x + r * 0.8,
          y - r * 0.6,
          x + 0.1 * r,
          y - 0.3 * r,
        ],
        rock
      )
      line(x - r * 0.7, y - r * 0.7, x, y - r, rim, 1.5)
    }
    function pipe(x, y, X, Y) {
      line(x + 5, y + 8, X + 5, Y + 8, black + '70', 16)
      for (const [w, c] of [
        [14, black],
        [10, shade],
        [6, rock],
        [2, rim],
      ])
        line(x, y - w * 0.15, X, Y - w * 0.15, c, w)
      const d = Math.hypot(X - x, Y - y)
      for (let i = 0; i < d; i += 42) {
        const a = x + ((X - x) * i) / d,
          b = y + ((Y - y) * i) / d
        rect(a - 8, b - 8, 16, 16, black)
        rect(a - 7, b - 6, 14, 10, metal[1])
        rect(a - 6, b - 6, 12, 2, metal[3])
      }
    }
    pipe(0, 39, 415, 39)
    pipe(415, 39, 454, -20)
    pipe(960, H + 4, 1025, H - 46)
    pipe(1025, H - 46, W, H - 46)
    for (let i = 0; i < 175; i++) {
      const x = pick(W),
        y = pick(H)
      for (let j = 0; j < 5; j++) boulder(x + pick(46), y + pick(22), pick(5) + 1)
      if (i % 4 === 0) {
        for (let j = 0; j < 4; j++) {
          const X = x + pick(16),
            h = 7 + pick(12)
          poly(
            [X, y, X - 5, y - h, X + 2, y - 4, X + 7, y - h * 0.8, X + 4, y],
            [1, 4].includes(map.land.theme)
              ? '#badae2'
              : map.land.theme === 3
                ? '#ff994a'
                : '#6c5735',
            clay,
            0.7
          )
        }
      }
    }
    function crate(x, y, w, h) {
      rect(x + 5, y + 6, w + 3, h, ink + '66')
      rect(x, y, w, h, black)
      rect(x + 2, y + 2, w - 4, h - 12, metal[1])
      rect(x + 2, y + 2, w - 4, 3, metal[3])
      for (let j = 4; j < w - 3; j += 6) rect(x + j, y + 5, 2, h - 17, metal[0])
      rect(x + 3, y + h - 9, 6, 5, spark)
    }
    for (const [a, b, w, h] of map.land.blocks) {
      const x = a * 40,
        y = b * 40,
        W = w * 40,
        H = h * 40
      poly(
        [
          x,
          y,
          x + W,
          y,
          x + W + 27,
          y + H - 2,
          x + W + 17,
          y + H + 13,
          x + 17,
          y + H + 9,
          x,
          y + H,
        ],
        ink + '57'
      )
      for (let j = 0; j < W; j += 10) {
        const q = pick(14)
        rect(x + j, y - 13 + q, 11, H + 12 - q, black)
        rect(x + j + 1, y + H - 32, 8, 30 - pick(9), [wall, clay, shade][pick(3)])
        boulder(x + j, y + H, 4 + pick(9))
      }
      const roof = [
        x,
        y - 5,
        x + 18,
        y - 22,
        x + W - 18,
        y - 22,
        x + W,
        y - 8,
        x + W,
        y + H - 45,
        x + W - 14,
        y + H - 29,
        x + 13,
        y + H - 29,
        x,
        y + H - 38,
      ]
      poly(roof, rock, clay, 3)
      poly(roof.slice(0, 8), null, rim, 3, false)
      for (let i = 0; i < w * h * 9; i++)
        rect(
          x + pick(W - 8),
          y - 8 + pick(H - 28),
          2 + pick(7),
          2,
          [rim + '88', clay + '80'][pick(2)]
        )
      for (let j = 0; j < w * h; j++) boulder(x + 10 + pick(W - 20), y + pick(H - 38), 4 + pick(10))
      if (w >= 4) {
        crate(x + 14, y - 4, 62, 45)
        crate(x + 81, y + 3, 39, 34)
        if (H > 90) pipe(x + 13, y + H - 48, x + W - 20, y + H - 48)
      } else {
        const X = x + W / 2,
          Y = y + H / 2
        oval(X, Y, 23, 12, black)
        rect(X - 23, Y - 28, 46, 28, metal[1])
        rect(X - 19, Y - 28, 7, 28, metal[0])
        oval(X, Y - 28, 23, 12, metal[0], ink, 2)
        oval(X, Y - 28, 15, 7, dark[1], metal[3], 2)
        rect(X - 3, Y - 62, 6, 36, black)
        rect(X - 2, Y - 65, 4, 4, spark)
      }
      for (const Y of [y - 12, y + H + 16]) {
        rect(x + 3, Y - 4, W - 6, 9, black)
        rect(x + 4, Y - 5, W - 8, 3, metal[3])
        for (let j = 6; j < W - 14; j += 16) line(x + j, Y + 3, x + j + 5, Y - 2, spark, 4)
      }
    }
    for (const [i, [x, y]] of map.land.points.entries()) {
      oval(x, y, 94, 94, ink + '32', rim + '88', 2)
      oval(x, y, 56, 42, black, clay, 6)
      oval(x, y - 6, 56, 42, metal[1], black, 2)
      oval(x, y - 6, 45, 32, dark[1], metal[0], 3)
      for (let j = 0; j < 12; j++) {
        const a = (j * TAU) / 12
        line(
          x + 37 * Math.cos(a),
          y - 6 + 26 * Math.sin(a),
          x + 52 * Math.cos(a),
          y - 6 + 39 * Math.sin(a),
          metal[3],
          3
        )
      }
      text('0' + (i + 1), x, y + 62, 20, cream + '99', 'center')
    }
    return canvas
  }
  // 战略地图使用带等高线的起伏地形，边界随中继站易手重绘。
  function chart(create, page, preview, heldIds) {
    const W = 840,
      H = 560,
      canvas = create(W, H),
      g = canvas.getContext('2d')
    const { rect, line, oval, poly, dash, text, gradient } = pen(g),
      rand = random(603 + page)
    const ids = C.pages[page]
    const points = ids.map((id) => C.sectors[id].pos.map((v, i) => v * (i ? H : W)))
    const heights =
      page === 2
        ? [
            '#0d203c',
            '#193057',
            '#25466b',
            '#305e83',
            '#447d95',
            '#4f9ea1',
            '#89c9c2',
            '#c5f1dc',
            '#ecfff4',
          ]
        : page === 1
          ? [
              '#2a1d2e',
              '#472636',
              '#6e333b',
              '#934137',
              '#ae513c',
              '#c4643c',
              '#db864f',
              '#f39966',
              '#ffcf92',
            ]
          : [
              '#142a35',
              '#203e47',
              '#485453',
              '#646551',
              '#7a7056',
              '#937954',
              '#ac8c62',
              '#c59f74',
              '#e3c48e',
            ]
    const zones = [],
      levels = []
    for (let y = 0; y < H; y += 2) {
      let prev = -1,
        level = 0
      for (let x = 0; x < W; x += 2) {
        const { cos, sin } = Math,
          U = x + page * 79 + 12 * sin(y / 17) + 6 * sin(x / 7 + y / 5) + 3 * sin(y / 2),
          V = y + page * 42 + 18 * cos(x / 39) + 6 * cos(x / 8) + 3 * cos(y / 3)
        let best = Infinity,
          zone = 0
        points.forEach(([a, b], i) => {
          const d = (U - page * 79 - a) ** 2 + (V - page * 42 - b) ** 2
          if (d < best) {
            best = d
            zone = ids[i]
          }
        })
        const alt =
          4.5 +
          1.2 * cos(U / 74 + V / 38) +
          0.82 * sin(V / 23) +
          0.6 * cos(U / 15) +
          0.5 * sin((U + V) / 8) +
          0.24 * rand() -
          4 * Math.max(0, 1 - y / 111, 1 - x / 124, 1 - (W - x) / 106, 1 - (H - y) / 126)
        const n = C.clamp(Math.floor(alt), 0, 8),
          own = heldIds.includes(zone)
        rect(x, y, 2, 2, heights[n])
        if (n > 1) {
          rect(x, y, 2, 2, own ? '#00728890' : zone === preview ? '#ffb04429' : '#61242438')
          if (n !== level || levels[x] !== n)
            rect(x, y, 2, 2, n > level ? '#ffe2a036' : '#181c2860')
        }
        for (const other of [prev, zones[x]])
          if (other >= 0 && other !== zone) {
            const front = own !== heldIds.includes(other)
            rect(x - 2, y - 2, front ? 5 : 3, front ? 5 : 3, front ? blue : '#271e1ba0')
          }
        prev = zones[x] = zone
        level = levels[x] = n
      }
    }
    for (let x = 0; x < W; x += 56) line(x, 0, x, H, '#fbedd325')
    for (let y = 0; y < H; y += 56) line(0, y, W, y, '#fbedd325')
    for (let j = 0; j < 32; j++) {
      const x = rand() * W,
        y = rand() * H
      if (points.some(([a, b]) => Math.hypot(a - x, b - y) < 90)) continue
      for (let i = 0; i < 8; i++) {
        const X = x + rand() * 56,
          Y = y + rand() * 22
        rect(X, Y, 7, 4, '#251f1ba8')
        rect(X, Y - 1, 7, 2, '#e9c08b99')
      }
    }
    rect(0, 0, W, H, gradient(0, H, '#08192388', '#08192300', '#08192300', '#081923bb'))
    for (const i of ids)
      for (const n of C.sectors[i].links) {
        if (n < i) continue
        const held = heldIds.includes(n) || heldIds.includes(i)
        line(...points[ids.indexOf(i)], ...points[ids.indexOf(n)], ink + '99', 7)
        dash(...points[ids.indexOf(i)], ...points[ids.indexOf(n)], held ? cream : '#d48069', 3, 8)
      }
    // 方位标与地理铭文
    poly([57, 46, 68, 85, 57, 77, 46, 85], cream, ink, 1.5)
    poly([57, 46, 57, 77, 46, 85], ink)
    text('N', 57, 32, 16, cream, 'center')
    text(C.theaters[page].split('').join(' '), 32, 516, 20, cream)
    text(
      ['S A L I N E   /   0 1', 'C O P P E R   /   0 2', 'T I D E   /   0 3'][page],
      33,
      539,
      12,
      cream
    )
    oval(57, 68, 25, 25, null, cream + '77', 1)
    return canvas
  }
  function vista(create, theme) {
    const canvas = create(440, 258),
      g = canvas.getContext('2d')
    const { rect, line, poly, gradient, oval } = pen(g),
      rand = random(56 + theme)
    const cool = theme === 1 || theme === 4
    rect(
      0,
      0,
      440,
      258,
      gradient(
        0,
        228,
        ...(theme === 4
          ? ['#131b47', '#397a9a', '#86ffdf']
          : theme === 3
            ? ['#622b48', '#f26439', '#ffd583']
            : cool
              ? ['#386078', '#a7decf', '#fff0b5']
              : ['#9d4d38', '#fb9851', '#fadc89'])
      )
    )
    if (theme === 4) {
      for (let i = 0; i < 220; i++) {
        const x = i * 2,
          y = 54 + Math.sin(i / 42) * 26 + Math.cos(i / 15) * 9
        line(x, y, x + 31, y - 85 - rand() * 40, '#57f9c84f', 2)
        line(x, y, x + 4, y - 12, '#b1fada61', 2)
      }
      for (let i = 0; i < 70; i++) oval(rand() * 440, rand() * 112, 1, 1, cream)
      oval(316, 70, 29, 29, '#c6f3eb')
    } else oval(319, 79, 55, 55, '#fff1ac')
    if (theme === 3) {
      poly(
        [
          0, 180, 0, 59, 61, 54, 90, 76, 104, 148, 253, 152, 265, 102, 319, 92, 324, 134, 397, 83,
          440, 73, 440, 176,
        ],
        '#71353a'
      )
      for (let i = 0; i < 35; i++)
        line(0, 65 + i * 3, 62 + rand() * 25, 62 + i * 3, '#ff914562', 1.5)
    }
    for (let i = 0; i < 73; i++)
      rect(rand() * 440, rand() * 146, rand() * 118, rand() * 3, '#ffeca838')
    for (let j = 0; j < 4; j++) {
      const color = (
        cool
          ? ['#6994a2', '#406779', '#28495a', '#152732']
          : ['#d67843', '#a34a30', '#582f2b', '#1f2428']
      )[j]
      const p = [-10, 260]
      for (let x = -10; x <= 460; x += 11)
        p.push(x, 134 + 28 * j + Math.sin(x / 44 + j) * 15 - rand() * 29)
      poly([...p, 460, 260], color)
      for (let i = 0; i < 6; i++) {
        const x = rand() * 440,
          y = 130 + j * 27,
          h = rand() * 55
        rect(x, y - h, 8 + rand() * 17, h + 10, color)
        rect(x + 4, y - h - 13, 2, 20, color)
      }
    }
    for (const [x, y, h] of [
      [365, 189, 120],
      [323, 181, 70],
      [40, 206, 87],
    ]) {
      for (const k of [-1, 1]) line(x + k * 13, y, x, y - h, ink, 3)
      for (let i = 0; i < 4; i++)
        line(x - 13 + i * 3, y - 24 * i, x + 10 - i * 3, y - 24 * i - 24, ink, 2)
      line(x, y - h, x, y - h - 28, ink, 2)
      rect(x - 15, y - h + 10, 30, 6, ink)
      rect(x - 2, y - h - 28, 4, 5, red)
    }
    g.save()
    g.translate(158, 229)
    g.scale(4.55, 4.55)
    model(g, theme === 4 ? 'kite' : theme === 3 ? 'pike' : 'ram', 0, 0.52, 1)
    g.restore()
    g.save()
    g.translate(296, 212)
    g.scale(1.52, 1.52)
    model(g, 'lynx', 0, 0.45)
    g.restore()
    for (let j = 0; j < 800; j++) rect(rand() * 440, rand() * 258, rand() * 2 + 1, 1, '#ffe4be40')
    rect(0, 0, 440, 258, gradient(177, 258, '#111d2400', '#111d24'))
    return canvas
  }
  const api = {
    pen,
    terrain,
    chart,
    vista,
    atlas,
    model,
    team,
    ink,
    cream,
    gold,
    blue,
    red,
    green,
    TAU,
  }
  if (typeof module !== 'undefined') module.exports = api
  else root.EmberArt = api
})(typeof globalThis === 'undefined' ? this : globalThis)
