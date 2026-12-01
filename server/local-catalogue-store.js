import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

export function createFileStore(path) {
  return {
    async read() {
      try {
        return { snapshot: JSON.parse(await readFile(path, 'utf8')) }
      } catch (error) {
        if (error.code === 'ENOENT' || error instanceof SyntaxError) return {}
        throw error
      }
    },
    async write(snapshot) {
      await mkdir(dirname(path), { recursive: true })
      const temporary = path + '.' + randomUUID() + '.tmp'
      try {
        await writeFile(temporary, JSON.stringify(snapshot))
        await rename(temporary, path)
      } finally {
        await rm(temporary, { force: true })
      }
    },
  }
}
