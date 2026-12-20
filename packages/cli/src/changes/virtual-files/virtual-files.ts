import { join } from 'node:path'

export type VirtualFiles = {
  read(path: string): Promise<string | null>
  write(path: string, content: string): Promise<void>
  remove(path: string): Promise<void>
  changed(): Map<string, string | null>
}

export function virtualFiles(cwd: string): VirtualFiles {
  const written = new Map<string, string | null>()
  const crlf = new Set<string>()
  const put = (path: string, content: string | null) => {
    written.delete(path)
    written.set(path, content)
  }
  return {
    async read(path) {
      const known = written.get(path)
      if (known !== undefined) return known
      const file = Bun.file(join(cwd, path))
      if (!await file.exists()) return null
      const text = await file.text()
      if (text.includes('\r\n')) crlf.add(path)
      return text.replaceAll('\r\n', '\n')
    },
    write: async (path, content) => put(path, content),
    remove: async path => put(path, null),
    changed: () => new Map([...written].map(([path, content]) => [path, content !== null && crlf.has(path) ? content.replaceAll('\n', '\r\n') : content])),
  }
}
