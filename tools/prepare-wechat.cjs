// 只生成独立的原生小游戏目录，不调用开发者工具或网络。
const fs = require('node:fs')
const path = require('node:path')
const { isDeepStrictEqual } = require('node:util')
const source = path.resolve(__dirname, '../minigame')
const configName = 'project.config.json'
const modules = ['arsenal', 'art', 'core', 'fronts', 'game', 'hangar', 'sound']
const runtime = ['game.js', 'game.json', ...modules.map((name) => 'src/' + name + '.js')]
const fail = (message) => {
  throw new Error(message)
}

function read(root, file) {
  const target = path.join(root, file)
  if (!fs.lstatSync(target, { throwIfNoEntry: false })?.isFile())
    fail('Expected regular file: ' + file)
  const data = fs.readFileSync(target)
  if (!data.length) fail('Empty file: ' + file)
  return data
}

function manifest(root) {
  for (const dir of [root, path.join(root, 'src')]) {
    if (!fs.lstatSync(dir).isDirectory()) fail('Expected real project directories.')
  }
  return JSON.parse(read(root, configName))
}

function project(config, id) {
  if (!id) return config
  if (id === 'touristappid') return { ...config, appid: id, isGameTourist: true }
  if (typeof id !== 'string' || !/^wx[0-9a-f]{16}$/.test(id)) fail('Invalid game AppID format.')
  return { ...config, appid: id }
}

function check(dir, config, files) {
  const actual = manifest(dir)
  if (!isDeepStrictEqual(actual, project(config, actual.appid)))
    fail('Unexpected project settings.')
  const names = fs
    .readdirSync(dir)
    .concat(fs.readdirSync(path.join(dir, 'src')).map((f) => 'src/' + f))
  if (!isDeepStrictEqual(names.sort(), [configName, 'src', ...runtime].sort()))
    fail('Unexpected or missing project files. Prepare a fresh directory.')
  for (const [name, data] of files)
    if (!data.equals(read(dir, name))) fail('Runtime mismatch: ' + name)
  console.log(
    'Verified native game:',
    actual.isGameTourist ? 'tourist' : actual.appid ? 'local ID' : 'ID required'
  )
}

function main([dest, option, ...extra]) {
  if (
    !dest ||
    dest.startsWith('-') ||
    extra.length ||
    ![undefined, '--check', '--tourist', '--appid-stdin'].includes(option)
  )
    fail('Usage: node tools/prepare-wechat.cjs NEW_DIRECTORY [--check|--tourist|--appid-stdin]')
  const dir = path.resolve(dest)
  const config = manifest(source)
  // 拒绝开发者工具回写到公开模板的身份、插件、私有路径或构建钩子。
  if (
    !isDeepStrictEqual(config, {
      description: '烬线指挥官 · 离线战役',
      compileType: 'game',
      libVersion: '3.18.3',
      projectname: 'emberline-command-game',
      setting: { es6: true, minified: false, urlCheck: true },
    })
  )
    fail('Invalid native game template. Use a clean checkout.')
  const files = runtime.map((name) => [name, read(source, name)])
  if (
    !isDeepStrictEqual(JSON.parse(files[1][1]), {
      deviceOrientation: 'landscape',
      showStatusBar: false,
    })
  )
    fail('Invalid landscape configuration.')
  for (const [name, data] of files) {
    if (/wx[0-9a-f]{16}|BEGIN [A-Z ]*PRIVATE KEY/i.test(data.toString()))
      fail('Review sensitive content: ' + name)
  }
  if (option === '--check') return check(dir, config, files)

  // 解析父目录的真实路径，禁止覆盖现有工程或把本机身份写入版本库。
  let parent = fs.realpathSync(path.dirname(dir))
  while (true) {
    if (parent === path.dirname(source) || fs.existsSync(path.join(parent, '.git')))
      fail('Choose a new directory outside version control.')
    if (parent === path.dirname(parent)) break
    parent = path.dirname(parent)
  }
  let id
  if (option === '--tourist') id = 'touristappid'
  if (option === '--appid-stdin') {
    if (process.stdin.isTTY) fail('Pipe the authorized game AppID via standard input.')
    id = fs.readFileSync(0, 'utf8').trim()
    if (!id || id === 'touristappid') fail('Expected an authorized game AppID.')
  }
  const local = project(config, id)
  if (fs.existsSync(dir)) fail('Directory already exists. Choose a new path.')
  fs.mkdirSync(dir, { mode: 0o700 })
  fs.mkdirSync(path.join(dir, 'src'), { mode: 0o700 })
  for (const [file, data] of [...files, [configName, JSON.stringify(local, null, 2) + '\n']])
    fs.writeFileSync(path.join(dir, file), data, { flag: 'wx', mode: 0o600 })
  check(dir, config, files)
}

try {
  main(process.argv.slice(2))
} catch (error) {
  // 不回显路径、输入内容或 JSON 解析片段。
  console.error(error.code || (error instanceof SyntaxError ? 'Invalid JSON.' : error.message))
  process.exitCode = 1
}
