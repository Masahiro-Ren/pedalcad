// Verify the actual archive, including its layout, permissions and bundled examples.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { constants, createReadStream, existsSync } from 'node:fs'
import { access, mkdtemp, readFile, readdir, realpath, rm } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import pkg from '../package.json' with { type: 'json' }

const windows = process.platform === 'win32'
const target = windows ? 'win' : 'linux'
const name = `PedalCAD-${pkg.version}-${target}-x64.${windows ? 'zip' : 'tar.gz'}`
const archive = path.resolve('release', name)
async function digest(file) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

async function checkLaunch(executable, profile) {
  // The mounted editor requests the component library through the preload bridge.
  // A new profile lets us distinguish that request from files left by a previous run.
  assert.ok(!existsSync(profile))
  const library = path.join(profile, 'components')
  console.log(`Starting ${path.basename(executable)} from the extracted archive with a fresh profile`)
  const child = spawn(executable, [`--user-data-dir=${profile}`], {
    cwd: path.dirname(executable), windowsHide: true, stdio: 'inherit'
  })
  await once(child, 'spawn')
  const closed = once(child, 'close')
  const running = () => child.exitCode === null && child.signalCode === null
  try {
    const deadline = Date.now() + 30000
    while (running() && Date.now() < deadline && !existsSync(library)) {
      await delay(200)
    }
    assert.ok(running(), `Packaged app exited during startup: ${child.exitCode ?? child.signalCode}`)
    assert.ok(existsSync(library), 'Editor did not request the library within 30 s')
    await delay(1500)
    assert.ok(running(), 'Packaged app closed immediately after loading the editor')
    console.log('PASS extracted executable started the editor and initialized its own component library')
  } finally {
    if (running()) child.kill()
    await closed
  }
}

assert.equal(await readFile(archive + '.sha256', 'utf8'), `${await digest(archive)}  ${name}\n`)

const out = await realpath('out')
const temp = await mkdtemp(path.join(out, 'portable-test-'))
const bundle = path.join(temp, 'PedalCAD')
try {
  execFileSync(windows ? 'tar.exe' : 'tar', ['-xf', archive, '-C', temp])
  assert.deepEqual(await readdir(temp), ['PedalCAD'])
  const exe = windows ? 'PedalCAD.exe' : 'pedalcad'
  await access(path.join(bundle, exe), constants.X_OK)
  await access(path.join(bundle, windows ? 'PedalCAD_wer.dll' : 'chrome-sandbox'))
  assert.deepEqual(await readdir(path.join(bundle, 'resources')), ['app.asar'])
  for (const file of ['resources/app.asar', exe, 'LICENSE.electron.txt', 'LICENSES.chromium.html',
    'locales/en-US.pak', 'locales/ja.pak', 'locales/zh-CN.pak']) {
    const original = path.join(out, 'portable', target + '-unpacked', file)
    assert.equal(await digest(path.join(bundle, file)), await digest(original), file)
  }
  for (const file of ['examples/two-loops.pedalcad', 'examples/loop-routing.pedalcad']) {
    assert.deepEqual(await readFile(path.join(bundle, file)), await readFile(file))
  }
  for (const file of ['LICENSE.txt', 'licenses/react.txt', 'licenses/react-dom.txt',
    'licenses/scheduler.txt', 'licenses/zustand.txt']) {
    assert.ok((await readFile(path.join(bundle, file))).length > 0, file)
  }
  console.log(`PASS ${name} checksum, extraction, executable, runtime assets, examples and licenses`)
  if (process.argv.includes('--launch')) {
    await checkLaunch(path.join(bundle, exe), path.join(temp, 'first run'))
  }
  if (process.argv.includes('--desktop')) {
    // Run the same isolated test harness against the extracted ASAR, without shipping test code.
    const electron = path.resolve('node_modules/electron/dist', windows ? 'electron.exe' : 'electron')
    execFileSync(electron, ['tests/desktop.cjs'], {
      stdio: 'inherit', env: { ...process.env, PEDALCAD_TEST_BUNDLE: bundle }
    })
  }
} finally {
  if (path.dirname(await realpath(temp)) === out) await rm(temp, { recursive: true, force: true, maxRetries: 3 })
}
