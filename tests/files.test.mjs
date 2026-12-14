import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import {writeDocument,readLibrary} from '../desktop/files.cjs'
import {sundaySet} from '../src/demo.mjs'
import {readProject} from '../src/model.mjs'

test('save and reopen a project with its own definitions and previous backup', async t => {
  const out = path.resolve(import.meta.dirname,'../out')
  await fs.mkdir(out,{recursive:true})
  const dir = await fs.mkdtemp(path.join(out,'test-'))
  t.after(async()=>{await fs.rm(dir,{recursive:true,force:true})})
  const project = sundaySet()
  const file=path.join(dir,'テスト.pedalcad')
  for (const name of ['First','回声','ディレイ']) {
    project.instances[0].label=name
    await writeDocument(file,JSON.stringify(project),true)
    assert.deepEqual(readProject(await fs.readFile(file,'utf8')),project)
  }
  assert.equal(readProject(await fs.readFile(file+'.bak','utf8')).instances[0].label,'回声')
  const data=JSON.stringify(project.definitions[0])
  await writeDocument(path.join(dir,'custom.json'),data)
  assert.deepEqual(await readLibrary(dir),[data])
  assert.equal((await fs.readdir(dir)).length,3)
})
