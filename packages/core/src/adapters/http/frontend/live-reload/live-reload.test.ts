import { afterEach }  from 'bun:test'
import { beforeEach } from 'bun:test'
import { describe }   from 'bun:test'
import { expect }     from 'bun:test'
import { test }       from 'bun:test'
import { mkdtemp }    from 'node:fs/promises'
import { rm }         from 'node:fs/promises'
import { utimes }     from 'node:fs/promises'
import { tmpdir }     from 'node:os'
import { join }       from 'node:path'
// --------------------------------------------------------
import { liveReload } from './live-reload'

let folder: string

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'newt-live-reload-'))
  await Bun.write(join(folder, 'index.html'), '<head></head>')
})

afterEach(() => rm(folder, { recursive: true }))

const at = (path: string, signal?: AbortSignal) => new Request(`http://app.test${path}`, signal ? { signal } : {})

describe('liveReload', () => {
  test('its script listens at its frontend\'s path', async () => {
    const reload = liveReload(folder, '/auth')

    const script = await reload.answer(at('/auth/__newt/live-reload.js'))

    expect(reload.tag).toBe('<script src="/auth/__newt/live-reload.js"></script>')
    expect(script?.headers.get('content-type')).toContain('javascript')
    expect(await script?.text()).toContain('new EventSource("/auth/__newt/live-reload")')
  })

  test('a page that listens is told when the frontend is built again', async () => {
    const reload = liveReload(folder)
    const listening = new AbortController()
    const events = await reload.answer(at('/__newt/live-reload', listening.signal))
    const reader = events!.body!.getReader()

    const later = new Date(Date.now() + 60_000)
    await utimes(join(folder, 'index.html'), later, later)
    const { value } = await reader.read()
    listening.abort()
    await reader.cancel()

    expect(events?.headers.get('content-type')).toBe('text/event-stream')
    expect(value).toBe('data: reload\n\n')
  })

  test('any other address is not its own', async () => {
    expect(await liveReload(folder).answer(at('/sign-in'))).toBeNull()
  })
})
