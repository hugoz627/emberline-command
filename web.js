;(function () {
  'use strict'
  const canvas = document.querySelector('canvas')
  const sound = EmberSound(() => new (window.AudioContext || window.webkitAudioContext)())
  const game = EmberGame({
    canvas,
    create(w, h) {
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      return c
    },
    touch: navigator.maxTouchPoints > 0,
    read: (k) => localStorage.getItem(k),
    write: (k, v) => localStorage.setItem(k, v),
    sound: sound.play,
  })
  let ratio = 1,
    active = null,
    last = 0
  function resize() {
    ratio = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
    game.resize(canvas.width, canvas.height)
    game.frame(0)
  }
  function coords(e) {
    const r = canvas.getBoundingClientRect()
    return [(e.clientX - r.left) * ratio, (e.clientY - r.top) * ratio]
  }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    sound.unlock()
    if (active !== null) {
      game.cancel()
      return
    }
    active = e.pointerId
    canvas.setPointerCapture(active)
    game.down(...coords(e), e.button, e.pointerType !== 'mouse', e.shiftKey)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (active === e.pointerId) game.move(...coords(e))
  })
  canvas.addEventListener('pointerup', (e) => {
    if (active === e.pointerId) {
      game.up(...coords(e))
      active = null
    }
  })
  canvas.addEventListener('pointercancel', () => {
    active = null
    game.cancel()
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      game.wheel(...coords(e), -e.deltaY)
    },
    { passive: false }
  )
  function keyboard(e) {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
    if (!/^[1-9asrf +=-]$|^Arrow|^Escape$/.test(key)) return
    if ((e.metaKey || e.ctrlKey) && !/^[1-9]$/.test(key)) return
    e.preventDefault()
    if (!e.repeat) game.key(key, e.ctrlKey || e.metaKey, e.type === 'keyup')
  }
  window.addEventListener('keydown', keyboard)
  window.addEventListener('keyup', keyboard)
  window.addEventListener('resize', resize)
  function hide() {
    active = null
    game.cancel()
    game.hide()
    last = 0
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hide()
  })
  window.addEventListener('pagehide', hide)
  window.addEventListener('blur', hide)
  function draw(t) {
    if (!document.hidden) game.frame(last ? (t - last) / 1000 : 0)
    last = t
    requestAnimationFrame(draw)
  }
  resize()
  requestAnimationFrame(draw)
})()
