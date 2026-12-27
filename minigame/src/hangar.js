// 三队总览只显示决定编成的信息。点机位打开兵谱，左列可直接换机位。
;(function (root) {
  'use strict'
  const C = typeof module !== 'undefined' ? require('./core.js') : root.EmberCore
  const tabs = ['换兵图鉴', ...C.slots, '小队专精']
  function hangar(ui, c, state, trial) {
    const {
      W,
      H,
      box,
      hot,
      btn,
      text,
      rect,
      unit,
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
      done,
      notify,
      back,
      start,
    } = ui
    const info = C.warning(c)
    const pick = (i, j, tab = 0) => {
      Object.assign(state, { i, j, tab, role: -1, kind: C.roster(c, i)[j], item: null })
    }
    function overview() {
      const w = (W - 80) / 3,
        y = 81,
        h = H - 177
      for (const [i, s] of C.squads.entries()) {
        const x = 24 + i * (w + 16),
          lv = C.level(c.xp[i])
        const ready = C.specs.some((spec, n) => lv >= spec.level && C.route(c, i, n) < 0)
        box(x, y, w, h, panel, i === c.reserve ? gold : border)
        text(s.name, x + 17, y + 28, 25, cream)
        text('Lv.' + lv + '  ·  ' + c.xp[i] + ' XP', x + 86, y + 29, 18, blue)
        text(
          '战损 ' + c.damage[i] + '/3',
          x + w - 17,
          y + 29,
          17,
          c.damage[i] ? red : muted,
          'right'
        )
        btn(
          x + 13,
          y + 53,
          w - 26,
          46,
          i === c.reserve ? '后备队  ·  12 秒可调入' : '首发  ·  点此转后备',
          () => {
            c.reserve = i
            done(s.name + ' 已转入后备')
          },
          i === c.reserve ? gold : blue
        )
        const step = (h - 169) / 4
        C.roster(c, i).forEach((kind, j) => {
          const Y = y + 107 + j * step,
            kit = C.loadout(c, i, j)
          rect(x + 12, Y, w - 24, step - 4, j % 2 ? '#1a2c36' : '#213640')
          unit(x + 45, Y + step / 2 + 12, kind, Math.min(0.9, step / 79))
          text(C.units[kind].name, x + 91, Y + step / 2 - 1, 21)
          const label = kit.map((id) =>
            !id ? '—' : C.fits(kind, id) ? C.items[id].name.slice(0, 2) + C.rank(c, i, id) : '停用'
          )
          text(
            label.join(' / '),
            x + w - 43,
            Y + step / 2,
            16,
            label.includes('停用') ? red : muted,
            'right'
          )
          text('›', x + w - 21, Y + step / 2 - 2, 27, gold, 'right')
          hot(x + 12, Y, w - 24, step, () => pick(i, j))
        })
        const base = y + h - 58
        btn(
          x + 13,
          base,
          w * 0.51,
          47,
          ready ? '专精 · 可选' : '小队专精',
          () => pick(i, 0, 4),
          ready ? ink : cream,
          ready ? gold : steel
        )
        btn(
          x + w * 0.51 + 23,
          base,
          w * 0.49 - 36,
          47,
          trial ? '无战损' : '检修 ◆1',
          () => {
            if (!c.damage[i]) return notify('小队状态完好')
            if (!c.scrap) return notify('检修需 1 零件')
            C.service(c, i, -1)
            done(s.name + ' 检修完成')
          },
          c.damage[i] ? gold : muted
        )
      }
      text(
        info.text || '点机位换兵或装配   /   武器 · 防护 · 战术',
        25,
        H - 49,
        20,
        info.text ? red : blue
      )
      btn(W - 381, H - 78, 164, 59, '返回地图', back)
      btn(W - 204, H - 78, 180, 59, c.sector < 1 ? '带队演练' : '出 击', start, ink, gold, 23)
    }
    if (state.tab === undefined) return overview()
    const { i, j, tab } = state
    const kind = C.roster(c, i)[j],
      kit = C.loadout(c, i, j)
    const x = 247,
      w = W - x - 24
    const X = 23,
      side = 208
    btn(
      X,
      81,
      side,
      54,
      '‹  编队总览',
      () => {
        delete state.tab
      },
      gold
    )
    tabs.forEach((label, n) =>
      btn(
        x + (n * (w + 8)) / 5,
        81,
        (w + 8) / 5 - 8,
        54,
        label,
        () => pick(i, j, n),
        cream,
        tab === n ? blue : steel,
        21
      )
    )
    box(X, 146, side, H - 166, panel, border)
    text(C.squads[i].name + '  /  ' + (i === c.reserve ? '后备' : '首发'), X + 16, 174, 21, gold)
    const step = (H - 299) / 4
    C.roster(c, i).forEach((k, index) => {
      const y = 200 + step * index
      const active = index === j
      box(X + 9, y, side - 18, step - 6, active ? '#1e4850' : steel, active ? blue : border, 5)
      unit(X + 43, y + step / 2 + 12, k, Math.min(0.88, step / 88))
      text(C.units[k].name, X + 84, y + step / 2 - 13, 20, active ? blue : cream)
      const id = C.loadout(c, i, index)[tab - 1]
      text(
        tab === 0 || tab === 4
          ? C.target(k)
          : id
            ? C.items[id].name + (C.fits(k, id) ? ' ' + C.rank(c, i, id) : ' 停')
            : '空槽',
        X + 84,
        y + step / 2 + 11,
        16,
        id && !C.fits(k, id) ? red : muted
      )
      hot(X + 9, y, side - 18, step - 6, () => pick(i, index, tab))
    })
    btn(X + 10, H - 88, side - 20, 56, c.sector < 1 ? '带队演练' : '出 击', start, ink, gold)
    if (tab === 0) {
      const filters = ['全部 18', ...C.roles]
      filters.forEach((label, n) =>
        btn(
          x + (n * (w + 8)) / 5,
          146,
          (w + 8) / 5 - 8,
          45,
          label,
          () => {
            state.role = n - 1
            if (n && C.units[state.kind].role !== n - 1)
              state.kind = Object.keys(C.units).find((k) => C.units[k].role === n - 1)
          },
          state.role === n - 1 ? gold : muted
        )
      )
      const cw = (w + 7) / 6,
        ch = (H - 332) / 3
      Object.keys(C.units)
        .filter((k) => state.role < 0 || C.units[k].role === state.role)
        .forEach((k, n) => {
          const X = x + (n % 6) * cw,
            y = 201 + Math.floor(n / 6) * ch
          const active = k === state.kind
          box(
            X,
            y,
            cw - 7,
            ch - 7,
            active ? '#234349' : panel,
            active ? gold : k === kind ? blue : border,
            6
          )
          unit(X + 40, y + ch / 2 + 14, k, Math.min(0.97, ch / 93))
          text(C.units[k].name, X + 88, y + ch / 2 - 14, 21, active ? gold : cream)
          text(
            k === kind ? '在编' : C.target(k),
            X + 88,
            y + ch / 2 + 11,
            16,
            k === kind ? blue : muted
          )
          hot(X, y, cw - 7, ch - 7, () => {
            state.kind = k
          })
        })
      const k = state.kind,
        d = C.units[k],
        profile = C.stats(c, i, j, k),
        y = H - 129
      const inactive = kit.filter((id) => id && !C.fits(k, id)).map((id) => C.items[id].name)
      box(x, y, w, 109, panel, border)
      text(
        d.name + '  /  ' + d.desc + '  ·  ' + (d.air ? '空中' : '地面') + '  ·  ' + C.target(k),
        x + 16,
        y + 23,
        19,
        blue
      )
      text(
        '耐久 ' +
          profile.hp +
          '    移速 ' +
          Math.round(profile.speed) +
          '    射程 ' +
          Math.round(profile.range) +
          '    ' +
          (d.heal ? '维修 ' : '火力 ') +
          Math.round(d.hit * profile.power) +
          ' / ' +
          d.delay +
          ' 秒',
        x + 16,
        y + 54,
        18
      )
      text(d.note, x + 16, y + 86, 18, gold)
      if (inactive.length)
        text('停用保留 · ' + inactive.join('、'), x + w - 16, y + 24, 16, red, 'right')
      btn(
        x + w - 193,
        y + 43,
        177,
        53,
        k === kind ? '已编入' : '编入 ' + d.name,
        () => {
          C.swap(c, i, j, k)
          done(inactive.length ? '不兼容件留槽停用，换回自动生效' : '已编入 ' + d.name)
        },
        k === kind ? muted : ink,
        k === kind ? steel : gold
      )
    } else if (tab === 4) {
      const xp = c.xp[i],
        lv = C.level(xp)
      const next =
        lv === 8
          ? '已满级'
          : '再得 ' +
            (3 - (xp % 3)) +
            ' XP  ·  下级 +' +
            (C.bonus(lv + 1) - C.bonus(lv)) +
            '%' +
            ([2, 5].includes(lv) ? ' 并解锁专精' : '')
      text(
        'Lv.' + lv + '  /  ' + xp + ' XP     火力与维修 +' + C.bonus(lv) + '%     ' + next,
        x,
        172,
        21,
        blue
      )
      const h = (H - 282) / 2
      C.specs.forEach((spec, n) => {
        const current = C.route(c, i, n),
          y = 201 + n * h,
          locked = !trial && lv < spec.level
        text('第 ' + (n + 1) + ' 阶', x, y + 30, 22, gold)
        text(trial ? '体验开放' : spec.level + ' 级解锁', x, y + 64, 17, muted)
        spec.choices.forEach(([name, desc], idx) => {
          const width = (w - 115) / 2,
            X = x + 115 + idx * width,
            active = current === idx
          box(X, y, width - 9, h - 12, active ? '#1a464e' : panel, active ? blue : border)
          text(name, X + 21, y + 31, 24, active ? blue : cream)
          text(
            active
              ? '已生效'
              : locked
                ? '未解锁'
                : trial || current === -1
                  ? '免费选择'
                  : '改选 ◆1',
            X + width - 29,
            y + 31,
            18,
            active ? blue : locked ? muted : gold,
            'right'
          )
          text(desc, X + 21, y + 72, 19, cream)
          hot(X, y, width - 9, h - 12, () => {
            if (active) return
            if (locked) return notify('小队达到 ' + spec.level + ' 级后解锁')
            if (!C.specialize(c, i, n, idx, trial)) return notify('改选需 1 零件')
            done(name + ' 已生效')
          })
        })
      })
      text(
        trial
          ? '体验可越级选择，重选免费。切换基础或满配会重置装备与专精。'
          : '每阶二选一，对全队生效。首选免费，点击另一项花 1 零件替换。',
        x,
        H - 48,
        19,
        muted
      )
    } else {
      const slot = tab - 1,
        old = kit[slot],
        choices = Object.values(C.items).filter((it) => it.slot === slot)
      const id = state.item || old || choices.find((it) => C.fits(kind, it.id)).id
      const it = C.items[id],
        r = C.rank(c, i, id),
        ok = C.fits(kind, id)
      const cw = (w + 8) / 4,
        ch = (H - 380) / 2
      choices.forEach((a, n) => {
        const X = x + (n % 4) * cw,
          y = 147 + Math.floor(n / 4) * ch
        const fit = C.fits(kind, a.id),
          active = a.id === id
        box(
          X,
          y,
          cw - 8,
          ch - 8,
          active ? '#254149' : panel,
          active ? gold : a.id === old ? blue : border
        )
        text(a.name, X + 16, y + ch / 2 - 17, 21, fit ? cream : muted)
        text('★' + C.rank(c, i, a.id), X + cw - 23, y + ch / 2 - 17, 18, gold, 'right')
        text(
          a.scope + '  /  ' + (!fit ? '不兼容' : a.id === old ? '已装' : '可装'),
          X + 16,
          y + ch / 2 + 12,
          17,
          !fit ? red : a.id === old ? blue : muted
        )
        hot(X, y, cw - 8, ch - 8, () => {
          state.item = a.id
        })
      })
      const y = H - 229
      box(x, y, w, 209, panel, border)
      const oldDesc = old
        ? C.items[old].name +
          ' · ' +
          (C.fits(kind, old) ? C.items[old].describe(C.rank(c, i, old)) : '不兼容，留槽停用')
        : '空槽'
      text('当前   ' + oldDesc, x + 18, y + 26, 18, muted)
      text('预览   ' + it.name + ' · ' + it.describe(r), x + 18, y + 61, 20, ok ? blue : red)
      text(r < 3 ? '下档   ' + it.describe(r + 1) : '已达三档上限', x + 18, y + 97, 18, gold)
      const count = C.roster(c, i).filter((k) => C.fits(k, id)).length
      const reason = '仅限' + it.scope + '单位，' + C.units[kind].name + ' 无法使用'
      text(
        !ok ? reason : '装卸免费 · 整队替换 ' + count + ' 台同槽，跳过不兼容机位',
        x + 18,
        y + 129,
        17,
        ok ? muted : red
      )
      text('图纸强化 · 全军共享', x + w - 19, y + 29, 17, gold, 'right')
      const inherited = C.legacy(c, i) === id
      if (inherited) text('原队继承二档', x + w - 19, y + 61, 17, green, 'right')
      if (ok) {
        // 同槽替换会同时失去旧件的加成，对比装备后常驻数值。
        const proposed = kit.slice()
        proposed[slot] = id
        function values(load) {
          const s = C.stats(c, i, j, kind, load)
          return [
            s.hp,
            Math.round(s.speed),
            Math.round(s.range),
            Math.round(s.power * C.units[kind].hit),
            Math.round(100 * (1 + s.claim)),
          ]
        }
        const before = values(kit),
          after = values(proposed)
        const names = ['耐久', '移速', '射程', C.units[kind].heal ? '维修' : '火力', '占站速度 %']
        let row = 0
        before.forEach((v, n) => {
          if (after[n] !== v)
            text(
              names[n] + '   ' + v + ' → ' + after[n],
              x + w - 19,
              y + 94 + row++ * 31,
              18,
              after[n] > v ? green : red,
              'right'
            )
        })
      }
      const action = (index, label, fn, color = cream, fill = steel) =>
        btn(x + 16 + (index * (w - 24)) / 4, y + 151, (w - 24) / 4 - 9, 46, label, fn, color, fill)
      action(
        0,
        !ok ? '不兼容' : old === id ? '已装配' : '装配本机',
        () => {
          if (!ok) return notify(reason)
          C.equip(c, i, j, slot, id)
          done('已装配 ' + it.name)
        },
        ok ? blue : muted
      )
      action(
        1,
        !ok ? '需兼容机位' : '整队套用 ×' + count,
        () => {
          if (!ok) return notify(reason)
          const n = C.equip(c, i, j, slot, id, true)
          done('已装 ' + n + ' 台，跳过 ' + (4 - n) + ' 台')
        },
        ok ? cream : muted
      )
      action(2, '卸下本机', () => {
        if (!old) return notify('本槽已空')
        C.equip(c, i, j, slot, null)
        state.item = old
        done('已卸下，图纸等级保留')
      })
      action(
        3,
        r === 3 ? '已满档' : trial ? '免费强化' : '强化 ◆' + (r + 1),
        () => {
          if (!ok) return notify(reason)
          if (r === 3) return notify('已达三档上限')
          if (!C.upgrade(c, i, id, trial)) return notify('零件不足，出击可获得零件')
          done(it.name + ' 强化至 ' + (r + 1) + ' 档')
        },
        r === 3 || !ok ? muted : ink,
        r === 3 || !ok ? steel : gold
      )
    }
  }
  if (typeof module !== 'undefined') module.exports = hangar
  else root.EmberHangar = hangar
})(typeof globalThis === 'undefined' ? this : globalThis)
