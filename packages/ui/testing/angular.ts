// Preloaded by bun test in packages/ui, after dom.ts, zone.ts and hooks.ts: Angular's TestBed, jest-dom's matchers, and the sources compiled
// for Angular's JIT.
import '@angular/compiler'
import '@testing-library/angular'
import { NgModule }                   from '@angular/core'
import { provideZoneChangeDetection } from '@angular/core'
import { getTestBed }                 from '@angular/core/testing'
import { BrowserTestingModule }       from '@angular/platform-browser/testing'
import { platformBrowserTesting }     from '@angular/platform-browser/testing'
import { plugin }                     from 'bun'
import { expect }                     from 'bun:test'
import { join }                       from 'node:path'
// --------------------------------------------------------
import { compile }                    from './compile'

const ZoneChangeDetection = NgModule({ providers: [provideZoneChangeDetection()] })(class {})

getTestBed().initTestEnvironment([BrowserTestingModule, ZoneChangeDetection], platformBrowserTesting(), {
  errorOnUnknownElements: true,
  errorOnUnknownProperties: true,
})
// Its types give the module a default export it does not have.
const { default: _, ...matchers } = await import('@testing-library/jest-dom/matchers')
expect.extend(matchers)

const ZONED = join(import.meta.dir, 'zoned.ts')

plugin({
  name: 'angular-jit',
  setup(build) {
    // The sources, in their entries' folders: not these helpers, nor what is installed or built.
    build.onLoad({ filter: /\/packages\/ui\/(?!testing\/|node_modules\/|dist\/)[^/]+\/.+\.ts$/ }, async ({ path }) => {
      const source = compile(path, await Bun.file(path).text())
      // On the test's first line, so that its source map still points at its lines.
      const zoned = path.endsWith('.test.ts') ? `import { afterEach, beforeEach, it, test } from '${ZONED}'; ` : ''
      return { contents: zoned + source, loader: 'js' }
    })
  },
})
