const fs = require('node:fs/promises')
const path = require('node:path')
const { randomUUID } = require('node:crypto')

// A failed write must never leave a partially serialized project at the chosen path.
async function writeDocument(file, json, backup = false) {
  const tmp = path.join(path.dirname(file), '.' + randomUUID() + '.tmp')
  await fs.writeFile(tmp, json, { flag: 'wx' }).catch(async error => {
    if (error.code !== 'EEXIST') await fs.rm(tmp, { force: true })
    throw error
  })
  try {
    if (backup) {
      try {
        await fs.copyFile(file, file + '.bak', fs.constants.COPYFILE_EXCL)
      } catch (error) {
        if (error.code === 'EEXIST') {
          await writeDocument(file + '.bak', await fs.readFile(file))
        } else if (error.code !== 'ENOENT') throw error
      }
    }
    await fs.rename(tmp, file)
  } finally {
    await fs.rm(tmp, { force: true })
  }
}

async function readLibrary(folder) {
  await fs.mkdir(folder, { recursive: true })
  const entries = await fs.readdir(folder, { withFileTypes: true })
  return Promise.all(entries.filter(e => e.isFile() && e.name.endsWith('.json'))
    .map(e => fs.readFile(path.join(folder, e.name), 'utf8').catch(() => '')))
}

module.exports = { writeDocument, readLibrary }
