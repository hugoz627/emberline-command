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
  if (hidden) return
  const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  const { windowWidth: w, windowHeight: h, safeArea: s } = info
  // 切换横竖屏时可能短暂返回零尺寸，或还在使用上次方向的安全区。
  if (!(w > 0 && h > 0)) return
  ratio = Math.min(info.pixelRatio || 1, 2)
  canvas.width = Math.round(w * ratio)
  canvas.height = Math.round(h * ratio)
  const insets = {}
  if (s && s.left >= 0 && s.right <= w && s.right - s.left > w / 2) {
    insets.l = s.left * ratio
    insets.r = (w - s.right) * ratio
  }
  if (s && s.top >= 0 && s.bottom <= h && s.bottom - s.top > h / 2) {
    insets.t = s.top * ratio
    insets.b = (h - s.bottom) * ratio
  }
  // 胶囊接口在部分基础库上缺失、抛错或暂时返回空矩形。
  let menuBottom = w > h ? 46 : 0
  try {
    const menu = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect()
    if (menu && menu.bottom > 0 && menu.bottom < h / 3) menuBottom = menu.bottom + 3
  } catch (e) {
    // 保留横屏菜单预留区。
  }
  insets.t = Math.max(insets.t || 0, Math.min(menuBottom, h / 3) * ratio)
  game.resize(canvas.width, canvas.height, insets)
  game.frame(0)
}
function coords(t) {
  const x = t.clientX === undefined ? t.pageX : t.clientX
  const y = t.clientY === undefined ? t.pageY : t.clientY
  return [x * ratio, y * ratio]
}
wx.onTouchStart((e) => {
  if (hidden || e.touches.length !== 1) {
    game.cancel()
    return
  }
  sound.unlock()
  game.down(...coords(e.touches[0]), 0, true)
})
wx.onTouchMove((e) => {
  if (!hidden && e.touches.length === 1) game.move(...coords(e.touches[0]))
  else game.cancel()
})
wx.onTouchEnd((e) => {
  if (hidden || e.touches?.length || e.changedTouches?.length !== 1) game.cancel()
  else game.up(...coords(e.changedTouches[0]))
})
wx.onTouchCancel(() => game.cancel())
function interrupt() {
  game.cancel()
  game.hide()
  sound.suspend()
}
wx.onHide(() => {
  hidden = true
  interrupt()
})
if (wx.onAudioInterruptionBegin) wx.onAudioInterruptionBegin(interrupt)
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
