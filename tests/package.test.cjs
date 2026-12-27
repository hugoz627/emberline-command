// 在一次性目录中模拟干净检出和开发工具留下的本机文件。
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { spawnSync } = require('node:child_process')

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'emberline-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const repo = path.join(dir, 'source')
  const src = path.join(repo, 'minigame')
  const out = path.join(dir, 'game')
  fs.cpSync(path.join(__dirname, '../minigame'), src, { recursive: true })
  const script = path.join(repo, 'tools/prepare-wechat.cjs')
  fs.mkdirSync(path.dirname(script))
  fs.copyFileSync(path.join(__dirname, '../tools/prepare-wechat.cjs'), script)
  function run(args = [], input = '', ok = true, dest = out) {
    const r = spawnSync(process.execPath, [script, dest, ...args], { encoding: 'utf8', input })
    if (input.trim()) assert(!('' + r.stdout + r.stderr).includes(input.trim()))
    if (ok) assert.equal(r.status, 0, r.stderr)
    else assert.equal(r.status, 1)
  }
  const config = (root = out) => JSON.parse(fs.readFileSync(path.join(root, 'project.config.json')))
  return { src, out, run, config }
}

test('Default package has no identity, no private overrides and only native files', (t) => {
  const { src, out, run, config } = setup(t)
  fs.writeFileSync(path.join(src, 'project.private.config.json'), 'local only')
  fs.writeFileSync(path.join(src, 'src/extra.js'), 'local only')
  run()
  assert.deepEqual(fs.readdirSync(out).sort(), [
    'game.js',
    'game.json',
    'project.config.json',
    'src',
  ])
  assert.equal(fs.readdirSync(path.join(out, 'src')).length, 7)
  assert.equal(config().compileType, 'game')
  assert.equal(config().libVersion, '3.18.3')
  assert.equal(config().appid, undefined)
  assert(!config().isGameTourist)
  assert.equal(config().setting.urlCheck, true)
  run(['--check'])
  run([], '', false)
  const runtime = path.join(out, 'game.js')
  fs.appendFileSync(runtime, ' ')
  run(['--check'], '', false)
  fs.copyFileSync(path.join(src, 'game.js'), runtime)
  fs.writeFileSync(path.join(out, 'app.json'), '{}')
  run(['--check'], '', false)
  fs.unlinkSync(path.join(out, 'app.json'))
  fs.writeFileSync(path.join(out, 'project.private.config.json'), '{}')
  run(['--check'], '', false)
})

test('Tourist and local identity are mutually exclusive and never modify the source', (t) => {
  const { src, out, run, config } = setup(t)
  const original = config(src)
  run(['--tourist'])
  assert.equal(config().isGameTourist, true)
  assert.equal(config().appid, 'touristappid')
  run(['--check'])
  const second = out + '-local'
  const value = 'wx' + '0'.repeat(16)
  run(['--appid-stdin'], 'invalid-value', false, second)
  run(['--appid-stdin', '--tourist'], value, false, second)
  run(['--appid-stdin'], value + '\n', true, second)
  assert.equal(config(second).appid, value)
  assert(!config(second).isGameTourist)
  run(['--check'], '', true, second)
  assert.deepEqual(config(src), original)
})

test('Wrong type, incomplete files, unsafe locations and links fail before writing', (t) => {
  const { src, out, run, config } = setup(t)
  run([], '', false, path.join(src, 'build'))
  const file = path.join(src, 'project.config.json')
  const original = config(src)
  fs.writeFileSync(file, JSON.stringify({ ...original, compileType: 'miniprogram' }))
  run([], '', false)
  fs.writeFileSync(file, JSON.stringify({ ...original, appid: 'unexpected' }))
  run([], '', false)
  fs.writeFileSync(file, JSON.stringify(original))
  const modulePath = path.join(src, 'src/art.js')
  fs.appendFileSync(modulePath, 'wx' + '0'.repeat(16))
  run([], '', false)
  fs.unlinkSync(modulePath)
  run([], '', false)
  fs.symlinkSync('core.js', modulePath)
  run([], '', false)
  assert(!fs.existsSync(out))
})
