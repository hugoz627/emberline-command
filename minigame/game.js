// 微信小游戏原生入口。第一张画布为屏幕，其余画布用作静态图层。
const canvas = wx.createCanvas()
const sound = require('./src/sound.js')(() =>
  wx.createWebAudioContext ? wx.createWebAudioContext() : null
)
const createGame = require('./src/game.js')
const game = createGame({
  canvas,
  touch: true,
  create(w, h) {
    const layer = wx.createCanvas()
    layer.width = w
    layer.height = h
    return layer
  },
  read: (k) => wx.getStorageSync(k),
  write: (k, v) => wx.setStorageSync(k, v),
  sound: sound.play,
})
let ratio = 1,
  hidden = false,
  last = 0
function resize() {
  const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  const { windowWidth: w, windowHeight: h, safeArea: s } = info
  ratio = Math.min(info.pixelRatio || 1, 2)
  canvas.width = Math.round(w * ratio)
  canvas.height = Math.round(h * ratio)
  const insets = s
    ? {
        t: s.top * ratio,
        l: s.left * ratio,
        r: Math.max(0, w - s.right) * ratio,
        b: Math.max(0, h - s.bottom) * ratio,
      }
    : {}
  let hasMenu = false
  if (wx.getMenuButtonBoundingClientRect) {
    const menu = wx.getMenuButtonBoundingClientRect()
    if (menu && menu.bottom > 0 && menu.bottom < h / 3) {
      hasMenu = true
      insets.t = Math.max(insets.t || 0, (menu.bottom + 3) * ratio)
    }
  }
  // 部分小游戏模拟器未提供胶囊尺寸，横屏时给右上系统菜单留出空间。
  if (w > h && !hasMenu) insets.t = Math.max(insets.t || 0, 46 * ratio)
  game.resize(canvas.width, canvas.height, insets)
  game.frame(0)
}
function coords(t) {
  const x = t.clientX === undefined ? t.pageX : t.clientX
  const y = t.clientY === undefined ? t.pageY : t.clientY
  return [x * ratio, y * ratio]
}
wx.onTouchStart((e) => {
  if (e.touches.length !== 1) {
    game.cancel()
    return
  }
  sound.unlock()
  game.down(...coords(e.touches[0]), 0, true)
})
wx.onTouchMove((e) => {
  if (e.touches.length === 1) game.move(...coords(e.touches[0]))
  else game.cancel()
})
wx.onTouchEnd((e) => {
  if (e.changedTouches.length) game.up(...coords(e.changedTouches[0]))
})
wx.onTouchCancel(() => game.cancel())
wx.onHide(() => {
  hidden = true
  game.cancel()
  game.hide()
})
wx.onShow(() => {
  hidden = false
  last = 0
  resize()
})
if (wx.onWindowResize) wx.onWindowResize(resize)
function draw() {
  const t = Date.now()
  if (!hidden) game.frame(last ? (t - last) / 1000 : 0)
  last = t
  requestAnimationFrame(draw)
}
resize()
requestAnimationFrame(draw)
