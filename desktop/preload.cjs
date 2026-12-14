const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', {
  open: kind => ipcRenderer.invoke('open', kind),
  save: (kind, data, name) => ipcRenderer.invoke('save', kind, data, name),
  library: () => ipcRenderer.invoke('library'),
  add: data => ipcRenderer.invoke('add', data),
  dirty: (modified, message) => ipcRenderer.send('dirty', modified, message)
})
