/** A context's stylesheet: its files, one after another, as they are, and the hash of what they say. */
export type Stylesheet = {
  /** Its text and hash now: read again whenever one of its files changed since. */
  now(): Promise<{ css: string, hash: string }>
  /** Its text now, gzipped: once each time it changes, a tenth of what it weighs. */
  gzipped(): Promise<Uint8Array<ArrayBuffer>>
}

/** The stylesheet of these CSS files, in their order: nothing compiles them, so each is CSS a browser reads. */
export function stylesheetOf(files: string[]): Stylesheet {
  let kept: { stamps: string, css: string, hash: string, gzip?: Uint8Array<ArrayBuffer> } | null = null
  return {
    async gzipped() {
      const { css } = await this.now()
      kept!.gzip ??= new Uint8Array(Bun.gzipSync(css))
      return kept!.gzip
    },
    async now() {
      const stamps = (await Promise.all(files.map(async file => {
        const each = Bun.file(file)
        if (!await each.exists()) {
          throw new Error(`The pages' styles name ${file}, which is not there`)
        }
        return `${file}@${each.lastModified}`
      }))).join('|')
      if (kept?.stamps !== stamps) {
        const css = (await Promise.all(files.map(file => Bun.file(file).text()))).join('\n')
        kept = { stamps, css, hash: Bun.hash(css).toString(36) }
      }
      return { css: kept.css, hash: kept.hash }
    },
  }
}
