import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { Arch, build, DIR_TARGET, Platform } from 'electron-builder'
import pkg from '../package.json' with { type: 'json' }

const target = process.argv[2]
const windows = target === 'win'
if (!['win', 'linux'].includes(target) || process.platform !== (windows ? 'win32' : 'linux') || process.arch !== 'x64') {
  throw new Error('Build package:win on Windows x64 or package:linux on Linux x64.')
}

// Use the same native runtime as npm start. Do not fetch a different Electron during packaging.
const electronDist = 'node_modules/electron/dist'
const electronVersion = JSON.parse(readFileSync('node_modules/electron/package.json', 'utf8')).version
if (!existsSync(path.join(electronDist, windows ? 'electron.exe' : 'electron')) ||
    readFileSync(path.join(electronDist, 'version'), 'utf8').trim() !== electronVersion) {
  throw new Error('Install the matching Electron runtime first with node node_modules/electron/install.js')
}

const stage = path.resolve('out', 'portable')
const app = path.join(stage, `${target}-unpacked`)
const bundle = path.join(stage, 'PedalCAD')
for (const dir of [path.resolve('out'), stage, app, path.resolve('release')]) {
  if (existsSync(dir) && realpathSync(dir) !== dir) throw new Error(`Unexpected build directory: ${dir}`)
}
if (existsSync(bundle)) throw new Error(`Already exists: ${bundle}`)
const platform = windows ? Platform.WINDOWS : Platform.LINUX
await build({
  targets: platform.createTarget(DIR_TARGET, Arch.x64),
  publish: 'never',
  config: {
    // Disable the inferred GitHub update feed (app-update.yml) even when publishing is off.
    publish: null,
    appId: 'io.github.masahiro-ren.pedalcad',
    productName: 'PedalCAD',
    directories: { output: stage },
    electronDist,
    electronVersion,
    npmRebuild: false,
    // Vite bundles the renderer. The desktop entry points use only Electron and Node built-ins.
    files: ['desktop/*.cjs', 'assets/icon.png', 'dist/**/*', '!node_modules/**'],
    extraFiles: [
      'examples/two-loops.pedalcad', 'examples/loop-routing.pedalcad',
      { from: 'LICENSE', to: 'LICENSE.txt' },
      ...['react', 'react-dom', 'scheduler', 'zustand'].map(name => ({
        from: `node_modules/${name}/LICENSE`, to: `licenses/${name}.txt`
      }))
    ],
    win: { icon: 'assets/icon.ico', signExecutable: false },
    linux: { executableName: 'pedalcad' }
  }
})

// An unpacked electronDist includes development-only files left out of a normal release.
rmSync(path.join(app, 'resources/default_app.asar'), { force: true })
rmSync(path.join(app, 'version'), { force: true })
if (windows && existsSync(path.join(app, 'electron_wer.dll'))) {
  renameSync(path.join(app, 'electron_wer.dll'), path.join(app, 'PedalCAD_wer.dll'))
}

// Use a single top-level folder on both platforms. Windows tar lacks path substitution.
const name = `PedalCAD-${pkg.version}-${target}-x64.${windows ? 'zip' : 'tar.gz'}`
mkdirSync('release', { recursive: true })
const archive = path.resolve('release', name)
const temp = path.join(stage, name)
renameSync(app, bundle)
try {
  execFileSync(windows ? 'tar.exe' : 'tar', [windows ? '-acf' : '-czf', temp, 'PedalCAD'], { cwd: stage })
} finally {
  renameSync(bundle, app)
}
renameSync(temp, archive)

const hash = createHash('sha256')
for await (const chunk of createReadStream(archive)) hash.update(chunk)
const checksum = `${hash.digest('hex')}  ${name}\n`
writeFileSync(archive + '.sha256', checksum)
console.log(`Created ${archive}\nSHA-256  ${checksum.trim()}`)
