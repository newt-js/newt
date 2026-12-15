import { $ }             from 'bun'
import { afterAll }      from 'bun:test'
import { afterEach }     from 'bun:test'
import { beforeAll }     from 'bun:test'
import { describe }      from 'bun:test'
import { expect }        from 'bun:test'
import { test }          from 'bun:test'
import { cp }            from 'node:fs/promises'
import { mkdir }         from 'node:fs/promises'
import { mkdtemp }       from 'node:fs/promises'
import { rename }        from 'node:fs/promises'
import { rm }            from 'node:fs/promises'
import { tmpdir }        from 'node:os'
import { join }          from 'node:path'
// --------------------------------------------------------
import type { Chromium } from './chromium'
import type { Tab }      from './chromium'
import { chromium }      from './chromium'

// End to end: @newt-js/ui as an app gets it. Its dist is built and packed; the app in ./app is installed from that
// tarball in a folder outside the repository, so no workspace link stands in for the package; Angular's application
// builder builds it, under Bun, with styles/nova.css; it is served, and driven in a headless Chromium over its DevTools.
// The app installs only what it uses: bun installs a package's required peers, never its optional ones.
//
// The same app, with ./tailwind-app laid over it, has a Tailwind of its own, which takes tailwind/nova.css in place of
// the built sheet: it is built and served beside the first, and checked for the theme it shares with the components.
//
// Chromium is the one CHROMIUM names, else the one on the PATH; CHROMIUM= runs none, and every test here is skipped.

const CHROMIUM = Bun.env.CHROMIUM ?? Bun.which('chromium') ?? Bun.which('chromium-browser') ?? ''

const UI = join(import.meta.dir, '../..')

/** nova's primary colours, light and dark, as the browser computes them. */
const PRIMARY = { light: 'oklch(0.205 0 0)', dark: 'oklch(0.922 0 0)' }
const PRIMARY_FOREGROUND = { light: 'oklch(0.985 0 0)', dark: 'oklch(0.205 0 0)' }

/** nova's border colour, light. */
const BORDER = 'oklch(0.922 0 0)'

const TRANSPARENT = 'rgba(0, 0, 0, 0)'

/** How long the page has to get where a test expects it. */
const SETTLE_MS = 5_000

/** A step of the setup, run and timed: what it took is printed as it ends. */
async function timed<T>(step: string, run: () => Promise<T>): Promise<T> {
  const start = performance.now()
  const result = await run()
  console.log(`${step}: ${Math.round(performance.now() - start)} ms`)
  return result
}

if (CHROMIUM === '') {
  test.skip('an app with @newt-js/ui runs in a browser: install Chromium, or set CHROMIUM', () => {})
} else {
  describe('an app with @newt-js/ui, installed from its tarball, in a browser', () => {
    let work: string
    let app: string
    let server: ReturnType<typeof Bun.serve>
    let browser: Chromium
    let tab: Tab
    /** The app with its own Tailwind: its tab is opened by its test, as a tab in the background is not painted. */
    let tailwindApp: string
    let tailwindServer: ReturnType<typeof Bun.serve>
    /** When Chromium was asked to start: the run in it is timed from there to its close. */
    let opened: number

    beforeAll(async () => {
      work = await mkdtemp(join(tmpdir(), 'newt-ui-consumer-'))
      app = join(work, 'app')
      tailwindApp = join(work, 'tailwind-app')
      // What the builds leave in a temporary folder (Node's compile cache…) is left in the work folder, removed with it.
      const temporary = join(work, 'tmp')
      await mkdir(temporary)
      $.env({ ...process.env, TMPDIR: temporary })
      await timed('build and pack @newt-js/ui', async () => {
        await $`bun run build`.cwd(UI).quiet()
        await $`bun pm pack --destination ${work} --quiet`.cwd(join(UI, 'dist')).quiet()
        // The name the app's package.json gives it, whatever the version.
        const [tarball] = await Array.fromAsync(new Bun.Glob('newt-js-ui-*.tgz').scan({ cwd: work, absolute: true }))
        await rename(tarball!, join(work, 'newt-js-ui.tgz'))
      })
      await cp(join(import.meta.dir, 'app'), app, { recursive: true })
      await cp(join(import.meta.dir, 'app'), tailwindApp, { recursive: true })
      await cp(join(import.meta.dir, 'tailwind-app'), tailwindApp, { recursive: true })
      const apps = [app, tailwindApp]
      await Promise.all(apps.map(forgetPackage))
      await timed('install the apps', () => Promise.all(apps.map(folder => $`bun install`.cwd(folder).quiet())))
      await timed('build the apps', () => Promise.all(apps.map(folder => $`bun --bun run build`.cwd(folder).quiet())))
      server = served(app)
      tailwindServer = served(tailwindApp)
      opened = performance.now()
      browser = await chromium(CHROMIUM)
      tab = await browser.tab()
      await tab.navigate(server.url.href)
      await until('document.querySelector("app-root #clicks") !== null', 'the app to start')
    }, 300_000)

    afterAll(async () => {
      try {
        await browser?.close()
        await server?.stop(true)
        await tailwindServer?.stop(true)
        console.log(`run in Chromium: ${Math.round(performance.now() - opened)} ms`)
      } finally {
        $.env(process.env)
        await rm(work, { recursive: true, force: true })
      }
    }, 15_000)

    afterEach(() => expect(tab.thrown).toEqual([]))

    /**
     * Drops @newt-js/ui from the lockfile of the app in `folder`, keeping every other pin: the lockfile holds the hash
     * of the tarball it was written with, and bun, given that hash, installs the tarball it kept from then, not the one
     * just packed.
     */
    async function forgetPackage(folder: string): Promise<void> {
      const lockfile = Bun.file(join(folder, 'bun.lock'))
      await Bun.write(lockfile, (await lockfile.text()).replace(/^ {4}"@newt-js\/ui": \[.*\n/m, ''))
    }

    /** The package's code in `folder`, a dist or an install of it: each file's hash, by its path. */
    async function code(folder: string): Promise<Record<string, string>> {
      const files = await Array.fromAsync(new Bun.Glob('fesm2022/*.mjs').scan(folder))
      return Object.fromEntries(await Promise.all(files.sort().map(async file => [file, Bun.hash(await Bun.file(join(folder, file)).bytes()).toString()])))
    }

    /** The app built in `folder`, served on a port the system gives. */
    function served(folder: string): ReturnType<typeof Bun.serve> {
      const built = join(folder, 'dist/browser')
      return Bun.serve({
        port: 0,
        async fetch(request) {
          const file = Bun.file(join(built, new URL(request.url).pathname))
          return new Response(await file.exists() ? file : Bun.file(join(built, 'index.html')))
        },
      })
    }

    /** Waits until `expression` is true in the page (the first app's, unless told): fails saying what it waited for. */
    async function until(expression: string, what: string, on: Tab = tab): Promise<void> {
      const deadline = Date.now() + SETTLE_MS
      while (!await on.evaluate<boolean>(expression)) {
        if (Date.now() > deadline) throw new Error(`Waited ${SETTLE_MS} ms for ${what}: ${expression}`)
        await Bun.sleep(20)
      }
    }

    const text = (selector: string) => tab.evaluate<string>(`document.querySelector(${JSON.stringify(selector)}).textContent.trim()`)

    /**
     * Clicks the element as a person does: the mouse pressed and released at its middle, once it is in view and still,
     * the same box two frames in a row, as an overlay is only once it is placed.
     */
    async function click(selector: string): Promise<void> {
      const element = `document.querySelector(${JSON.stringify(selector)})`
      await until(`${element} !== null`, `${selector} to be there`)
      const { x, y } = await tab.evaluate<{ x: number, y: number }>(`(async () => {
        const element = ${element}
        element.scrollIntoView({ block: 'center' })
        const box = () => new Promise(placed => requestAnimationFrame(() => placed(element.getBoundingClientRect())))
        let [before, now] = [await box(), await box()]
        while (JSON.stringify(before) !== JSON.stringify(now)) [before, now] = [now, await box()]
        return { x: now.left + now.width / 2, y: now.top + now.height / 2 }
      })()`)
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
        await tab.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
      }
    }

    async function press(key: string, keyCode: number): Promise<void> {
      for (const type of ['keyDown', 'keyUp']) {
        await tab.send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: keyCode })
      }
    }

    test('the components render', async () => {
      expect(await tab.evaluate(`[
        document.querySelector('#open').dataset.variant,
        document.querySelector('#fruit [role=combobox]').textContent.trim(),
        document.querySelector('#name').dataset.slot,
        document.querySelector('#agree input[type=checkbox]').checked,
        [...document.querySelectorAll('#tabs [role=tab]')].map(tab => tab.textContent.trim()),
        document.querySelectorAll('#slides [data-slot=carousel-item]').length,
      ]`)).toEqual(['outline', 'Apple', 'input', false, ['First', 'Second'], 2])
      // The carousel's optional peer, Embla, is loaded and started.
      expect(await text('#slides-ready')).toBe('true')
    })

    test('a click on the button runs its handler', async () => {
      await click('#count')
      await until('document.querySelector("#clicks").textContent === "1"', 'the click to be counted')
    })

    test('the dialog opens with its component, and closes on Escape and on its close button', async () => {
      const shown = 'document.querySelector("[role=dialog] #greeting") !== null'
      const gone = 'document.querySelector("#greeting") === null'
      await click('#open')
      await until(shown, 'the dialog to show its component')
      await press('Escape', 27)
      await until(gone, 'Escape to close the dialog')
      await click('#open')
      await until(shown, 'the dialog to open again')
      await click('[role=dialog] [data-slot=dialog-close]')
      await until(gone, 'the close button to close the dialog')
    })

    test('choosing an option of the select changes the value bound to it', async () => {
      await click('#fruit [role=combobox]')
      await until('document.querySelector("[role=option][value=pear]") !== null', 'the options to show')
      await click('[role=option][value=pear]')
      await until('document.querySelector("#fruit-value").textContent === "pear"', 'the bound value to be pear')
      expect(await text('#fruit [role=combobox]')).toBe('Pear')
    })

    test('typing in the input updates its model', async () => {
      await click('#name')
      await tab.send('Input.insertText', { text: 'Ada' })
      await until('document.querySelector("#name-value").textContent === "Ada"', 'the model to be Ada')
    })

    test('the checkbox toggles its model', async () => {
      await click('#agree input[type=checkbox]')
      await until('document.querySelector("#agree-value").textContent === "true"', 'the checkbox to be checked')
      await click('#agree input[type=checkbox]')
      await until('document.querySelector("#agree-value").textContent === "false"', 'the checkbox to be unchecked')
    })

    test('the tabs switch their panel', async () => {
      const showing = (id: string) => `!document.querySelector("#${id}").closest("[role=tabpanel]").hidden`
      expect(await tab.evaluate(`[${showing('first')}, ${showing('second')}]`)).toEqual([true, false])
      await click('#tabs [role=tab]:nth-child(2)')
      await until(`${showing('second')} && !(${showing('first')})`, 'the second panel to show alone')
      expect(await tab.evaluate('document.querySelector("#tabs [role=tab]:nth-child(2)").getAttribute("aria-selected")')).toBe('true')
    })

    test('styles/nova.css paints the button with the primary colour, and the dialog\'s panel', async () => {
      expect(await tab.evaluate('getComputedStyle(document.querySelector("#count")).backgroundColor')).toBe(PRIMARY.light)
      await click('#open')
      // Its content is there before the panel's first render, which gives it its classes.
      await until('document.querySelector("[role=dialog][data-state=open] #greeting") !== null', 'the dialog to open')
      const { radius, background } = await tab.evaluate<{ radius: string, background: string }>(`(() => {
        const { borderRadius, backgroundColor } = getComputedStyle(document.querySelector('[role=dialog]'))
        return { radius: borderRadius, background: backgroundColor }
      })()`)
      expect(radius).not.toBe('0px')
      expect(background).not.toBe(TRANSPARENT)
      await press('Escape', 27)
      await until('document.querySelector("#greeting") === null', 'the dialog to close')
    })

    test('a dark class on <html> turns the components dark', async () => {
      // The button's text and background, once its transition to them has ended.
      const buttonIs = (scheme: 'light' | 'dark') => {
        const expected = JSON.stringify([PRIMARY_FOREGROUND[scheme], PRIMARY[scheme]])
        const style = 'getComputedStyle(document.querySelector("#count"))'
        return until(`JSON.stringify([${style}.color, ${style}.backgroundColor]) === ${JSON.stringify(expected)}`, `the button to be ${scheme}`)
      }
      await buttonIs('light')
      await tab.evaluate('document.documentElement.classList.add("dark")')
      await buttonIs('dark')
      await tab.evaluate('document.documentElement.classList.remove("dark")')
      await buttonIs('light')
    })

    test('an app with its own Tailwind and tailwind/nova.css shares one theme with the components', async () => {
      const tailwind = await browser.tab()
      await tailwind.navigate(tailwindServer.url.href)
      await until('document.querySelector("app-root #clicks") !== null', 'the app with Tailwind to start', tailwind)
      const style = (selector: string, properties: string[]) => tailwind.evaluate<string[]>(`(() => {
        const style = getComputedStyle(document.querySelector(${JSON.stringify(selector)}))
        return ${JSON.stringify(properties)}.map(property => style[property])
      })()`)
      // `bg-primary` is the same colour on the app's element and on the button, whose style and utilities, found in the
      // package's code, the app's Tailwind built (`select-none` is the button's own).
      expect(await style('#own', ['backgroundColor'])).toEqual([PRIMARY.light])
      // Once the button's transition to its colour has ended.
      const button = 'getComputedStyle(document.querySelector("#count")).backgroundColor'
      await until(`${button} === ${JSON.stringify(PRIMARY.light)}`, 'the button to be primary', tailwind)
      expect(await style('#count', ['userSelect'])).toEqual(['none'])
      // The app's own utility, and a border in the theme's colour: Tailwind's reset came once, before the theme's.
      expect(await style('#own', ['paddingTop', 'borderTopWidth', 'borderTopStyle', 'borderTopColor'])).toEqual(['13px', '1px', 'solid', BORDER])
      expect(tailwind.thrown).toEqual([])
      await tailwind.close()
    })

    test('both apps have the package just built, not one bun kept from an earlier run', async () => {
      const built = await code(join(UI, 'dist'))
      expect(await code(join(app, 'node_modules/@newt-js/ui'))).toEqual(built)
      expect(await code(join(tailwindApp, 'node_modules/@newt-js/ui'))).toEqual(built)
    })

    test('the optional peers the app does not use are not installed', async () => {
      const unused = ['@angular/router', '@tanstack/angular-table', 'ngx-sonner']
      const installed = await Promise.all(unused.map(name => Bun.file(join(app, 'node_modules', name, 'package.json')).exists()))
      expect(installed).toEqual(unused.map(() => false))
    })
  })
}
