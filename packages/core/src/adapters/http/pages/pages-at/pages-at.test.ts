import { afterEach } from 'bun:test'
import { describe }  from 'bun:test'
import { expect }    from 'bun:test'
import { test }      from 'bun:test'
import { mkdtemp }   from 'node:fs/promises'
import { rm }        from 'node:fs/promises'
import { tmpdir }    from 'node:os'
import { join }      from 'node:path'
// --------------------------------------------------------
import { answerOf }  from '../../serve/answer-of/answer-of'
import { pagesAt }   from './pages-at'

const folders: string[] = []

afterEach(async () => {
  for (const each of folders.splice(0)) {
    await rm(each, { recursive: true })
  }
})

/** A folder of pages: each file's path, and its code. */
async function pages(files: Record<string, string>): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'newt-pages-'))
  folders.push(folder)
  for (const [file, code] of Object.entries(files)) {
    await Bun.write(join(folder, file), code)
  }
  return folder
}

const painting = (text: string) => `export default () => ${JSON.stringify(text)}\n`

describe('pagesAt', () => {
  test('each page.tsx answers HTML at the path of its folders, a [param] folder one of its segments', async () => {
    const folder = await pages({
      'page.tsx': painting('<h1>home</h1>'),
      'contacts/page.tsx': painting('<h1>contacts</h1>'),
      'contacts/[contactId]/page.tsx': 'export default ({ params }) => `<h1>${params.contactId}</h1>`\n',
      'contacts/contact-row.tsx': painting('not a page'),
      'contacts/contact-row/row.tsx': painting('not a page'),
    })
    const router = await pagesAt(folder, '')
    const at = async (path: string) => answerOf([router], new Request(`http://ws.test${path}`))

    const home = (await at('/'))!
    expect(home.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(await home.text()).toBe('<h1>home</h1>')
    expect(await (await at('/contacts'))!.text()).toBe('<h1>contacts</h1>')
    expect(await (await at('/contacts/c-1'))!.text()).toBe('<h1>c-1</h1>')
    expect(await (await at('/contacts/contact-row'))!.text()).toBe('<h1>contact-row</h1>')
    expect(await at('/contacts/contact-row/row')).toBeNull()
  })

  test('under a prefix, its root page answers at the prefix', async () => {
    const router = await pagesAt(await pages({ 'page.tsx': painting('auth'), 'sign-in/page.tsx': painting('sign in') }), '/auth')

    expect(await (await answerOf([router], new Request('http://ws.test/auth')))!.text()).toBe('auth')
    expect(await (await answerOf([router], new Request('http://ws.test/auth/sign-in')))!.text()).toBe('sign in')
  })

  test('a page that answers a Response of its own answers it as it is', async () => {
    const router = await pagesAt(await pages({ 'page.tsx': 'export default () => Response.redirect("http://ws.test/contacts", 302)\n' }), '')

    expect((await answerOf([router], new Request('http://ws.test/')))!.status).toBe(302)
  })

  test('two pages at one path, or a page.tsx that gives no page, stop it', async () => {
    await expect(pagesAt(await pages({ '[a]/page.tsx': painting('a'), '[b]/page.tsx': painting('b') }), '')).rejects.toThrow('[a]/page.tsx and [b]/page.tsx are both the page at /:b')
    await expect(pagesAt(await pages({ 'page.tsx': 'export const x = 1\n' }), '')).rejects.toThrow('page.tsx gives no page: export default page(…)')
  })
})
