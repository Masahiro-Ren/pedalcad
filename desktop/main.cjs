const { app, BrowserWindow, dialog, ipcMain, Menu } = require('electron')
const path = require('node:path')
const fs = require('node:fs/promises')
const { randomUUID } = require('node:crypto')
const { readLibrary, writeDocument } = require('./files.cjs')

let win
let modified = false
let warning = ''
const libraryFolder = () => path.join(app.getPath('userData'), 'components')
function format(kind) {
  if (kind === 'project') return { name: 'PedalCAD', extensions: ['pedalcad'] }
  if (kind === 'component') return { name: 'JSON', extensions: ['json'] }
  throw new Error('Unknown file type')
}
ipcMain.handle('open', async (_, kind) => {
  const file = format(kind)
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    properties: ['openFile'], filters: kind === 'project' ? [file, {name:'Backup', extensions:['bak']}] : [file]
  })
  if (canceled) return null
  return { name: path.basename(filePaths[0]), json: await fs.readFile(filePaths[0], 'utf8') }
})
ipcMain.handle('save', async (_, kind, data, name) => {
  const file = format(kind)
  const safeName = String(name).replace(/[\\/:*?"<>|]/g, '_').slice(0, 96)
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    defaultPath: safeName + '.' + file.extensions[0], filters: [file]
  })
  if (canceled) return null
  await writeDocument(filePath, data, kind === 'project')
  return path.basename(filePath)
})
ipcMain.handle('library', () => readLibrary(libraryFolder()))
ipcMain.handle('add', async (_, data) => {
  const folder = libraryFolder()
  await fs.mkdir(folder, { recursive: true })
  await writeDocument(path.join(folder, randomUUID() + '.json'), data)
})
ipcMain.on('dirty', (_, flag, message) => {
  modified = flag
  warning = message
})

function createWindow() {
  modified = false
  win = new BrowserWindow({
    width: 1480, height: 940, minWidth: 1024, minHeight: 680,
    icon: path.join(__dirname, '../assets/icon.png'),
    backgroundColor: '#12171e',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true }
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', e => e.preventDefault())
  win.on('close', e => {
    if (modified && dialog.showMessageBoxSync(win, {
      type: 'question', message: warning, buttons: ['Cancel', 'Discard'], cancelId: 0, defaultId: 0
    }) !== 1) e.preventDefault()
  })
  win.loadFile(path.join(__dirname, '../dist/index.html'))
}
app.whenReady().then(() => {
  Menu.setApplicationMenu(process.platform === 'darwin' ?
    Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null)
  createWindow()
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow() })
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
