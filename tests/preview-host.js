// Browser-only renderer test adapter. No access to Electron, IPC or native paths.
const components = () => JSON.parse(localStorage.getItem('testComponents') || '[]')
window.desktop = {
  projectChanged() {}, // The preview downloads a copy on every save.
  async library() {return components()},
  async add(json) {localStorage.setItem('testComponents',JSON.stringify([...components(),json]))},
  async open(kind) {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = kind === 'project' ? '.pedalcad,.bak' : '.json'
    const file = await new Promise(resolve=>{
      input.onchange = ()=>resolve(input.files[0])
      input.oncancel = ()=>resolve(null)
      input.click()
    })
    return file && {name:file.name,json:await file.text()}
  },
  async save(kind,data,name) {
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([data],{type:kind==='cables'?'text/csv':'application/json'}))
    link.download=name+(kind==='project'?'.pedalcad':kind==='cables'?'.csv':'.json')
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
    return link.download
  },
  dirty(flag) { window.onbeforeunload=flag?e=>e.preventDefault():null }
}
