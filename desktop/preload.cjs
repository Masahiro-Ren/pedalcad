const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', {
  open: kind => ipcRenderer.invoke('open', kind),
  projectChanged: opened => ipcRenderer.send('project-changed', opened),
  save: (kind, data, name, overwrite) => ipcRenderer.invoke('save', kind, data, name, overwrite),
  library: () => ipcRenderer.invoke('library'),
  add: data => ipcRenderer.invoke('add', data),
  dirty: (modified, message) => ipcRenderer.send('dirty', modified, message)
})
