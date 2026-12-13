import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
// --------------------------------------------------------
import { pageRegistration } from './pages-group'

/** `registerWsPages` with this body, and what it is given before it. */
const pages = (body: string, before = '') => `${before}export function registerWsPages(router: HttpRouter): void {\n${body}\n}\n`

const placed = (code: string, path = '/invoices') => pageRegistration(code, 'registerWsPages', 'registerInvoicesPage', path, 'ws.pages.ts')

describe('pageRegistration', () => {
  test('on the router, saying nothing, with no pages yet, or every one on it with no options', () => {
    expect(placed('')).toEqual({ line: '  registerInvoicesPage(router.group(\'/invoices\'))' })
    expect(placed(pages(''))).toEqual({ line: '  registerInvoicesPage(router.group(\'/invoices\'))' })
    expect(placed(pages('  registerContactsPage(router.group(\'/contacts\'))\n  registerHomePage(router.group(\'\'))'))).toEqual({ line: '  registerInvoicesPage(router.group(\'/invoices\'))' })
  })

  test('inside the one group with a middleware every page is in, at its path under the group\'s', () => {
    const guarded = pages('  const app = router.group(\'\', { middleware: signedIn })\n  registerContactsPage(app.group(\'/contacts\'))')
    expect(placed(guarded)).toEqual({ line: '  registerInvoicesPage(app.group(\'/invoices\'))', guardedBy: 'app' })
    expect(placed(pages('  const app = router.group(\'\', { middleware: signedIn })'))).toEqual({ line: '  registerInvoicesPage(app.group(\'/invoices\'))', guardedBy: 'app' })
    const admin = pages('  const admin = router.group(\'/admin\', { middleware })\n  registerUsersPage(admin.group(\'/users\'))')
    expect(placed(admin, '/admin/invoices')).toEqual({ line: '  registerInvoicesPage(admin.group(\'/invoices\'))', guardedBy: 'admin' })
  })

  test('anything else, on the router, saying it is guarded by none and how to move it', () => {
    const layouts = {
      'outside its group': pages('  const app = router.group(\'/admin\', { middleware })\n  registerUsersPage(app.group(\'/users\'))'),
      'inline in its group': pages('  registerContactsPage(router.group(\'/contacts\', { middleware: signedIn }))'),
      'a group in a group': pages('  const app = router.group(\'\', { middleware: signedIn })\n  const inner = app.group(\'/x\')\n  registerContactsPage(inner.group(\'/contacts\'))'),
      'its options in a const': pages('  const app = router.group(\'\', options)\n  registerContactsPage(app.group(\'/contacts\'))', 'const options = { middleware: signedIn }\n'),
      'its options spread': pages('  const app = router.group(\'\', { ...options })\n  registerContactsPage(app.group(\'/contacts\'))'),
      'a helper': pages('  const app = guarded(router)\n  registerContactsPage(app.group(\'/contacts\'))', 'const guarded = (r: HttpRouter) => r.group(\'\', { middleware: signedIn })\n'),
      'a group in a block': pages('  if (on) {\n    const app = router.group(\'\', { middleware: signedIn })\n    registerContactsPage(app.group(\'/contacts\'))\n  }'),
      'an arrow function': 'export const registerWsPages = (router: HttpRouter) => {\n  registerContactsPage(router.group(\'/contacts\'))\n}\n',
      'pages in and out of the guard': pages('  const app = router.group(\'\', { middleware: signedIn })\n  registerHomePage(router.group(\'\'))\n  registerContactsPage(app.group(\'/contacts\'))'),
      'two guards': pages('  const app = router.group(\'\', { middleware: a })\n  const admin = router.group(\'/admin\', { middleware: b })\n  registerContactsPage(app.group(\'/contacts\'))'),
    }
    for (const [layout, code] of Object.entries(layouts)) {
      const registration = placed(code)
      expect(registration.line, layout).toBe('  registerInvoicesPage(router.group(\'/invoices\'))')
      expect(registration.warning, layout).toContain('guarded by none: anyone may open it. If not anyone may, move its line into the group of its guard')
      expect(registration.guardedBy, layout).toBeUndefined()
    }
  })
})
