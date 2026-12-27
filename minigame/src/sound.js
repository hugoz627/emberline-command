// 用短噪声包络和扫频合成机械声，不依赖音频文件。
;(function (root) {
  'use strict'
  function effects(open) {
    let audio = null,
      interrupted = false,
      failed = false
    const last = {}
    // 部分运行时返回 Promise，系统暂时拒绝播放时允许下一次手势重试。
    function changeState(method) {
      try {
        const pending = audio[method]()
        if (pending && pending.catch)
          pending.catch(() => {
            interrupted = true
          })
      } catch (e) {
        interrupted = true
      }
    }
    function suspend() {
      if (interrupted) return
      interrupted = true
      if (audio && audio.suspend) changeState('suspend')
    }
    function unlock() {
      if (failed) return
      try {
        if (!audio) audio = open()
        const resume = interrupted || (audio && audio.state === 'suspended')
        interrupted = false
        if (audio && resume && audio.resume) changeState('resume')
      } catch (e) {
        failed = true
      }
    }
    function play(kind) {
      if (!audio || failed || interrupted) return
      try {
        const t = audio.currentTime || 0
        if (t - (last[kind] === undefined ? -1 : last[kind]) < 0.09) return
        last[kind] = t
        const boom = kind === 'boom',
          shell = kind === 'shell',
          capture = kind === 'capture',
          tap = kind === 'tap'
        const duration = boom ? 0.48 : shell ? 0.24 : capture ? 0.23 : 0.085,
          rate = audio.sampleRate || 44100
        const buffer = audio.createBuffer(1, Math.floor(duration * rate), rate),
          samples = buffer.getChannelData(0)
        let value = 0,
          phase = 0
        for (let i = 0; i < samples.length; i++) {
          const p = i / samples.length,
            f = capture
              ? 420 + p * 560
              : tap
                ? 970 - p * 600
                : boom
                  ? 96 - p * 70
                  : shell
                    ? 161 - p * 130
                    : 435 - p * 300
          phase += (Math.PI * 2 * f) / rate
          value = value * 0.82 + (Math.random() - 0.5) * 0.36
          samples[i] =
            (Math.sin(phase) * 0.09 + (capture || tap ? 0 : value * (boom ? 0.92 : 0.46))) *
            (1 - p) ** 2
        }
        const src = audio.createBufferSource()
        src.buffer = buffer
        src.connect(audio.destination)
        src.start(0)
      } catch (e) {
        failed = true
      }
    }
    return { unlock, play, suspend }
  }
  if (typeof module !== 'undefined') module.exports = effects
  else root.EmberSound = effects
})(typeof globalThis === 'undefined' ? this : globalThis)
