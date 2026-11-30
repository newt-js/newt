import { mkdirSync }    from 'node:fs'
import { mkdtempSync }  from 'node:fs'
import { realpathSync } from 'node:fs'
import { tmpdir }       from 'node:os'
import { join }         from 'node:path'
// --------------------------------------------------------
import { asRule }       from '../../testing/testing'
import { tester }       from '../../testing/testing'
import { routeParent }  from './route-parent'

const CONTEXT = join(realpathSync(mkdtempSync(join(tmpdir(), 'newt-route-parent-'))), 'src/contexts/notes')

for (const module of ['folder', 'note', 'note-version', 'category', 'box']) {
  mkdirSync(join(CONTEXT, 'modules', module), { recursive: true })
}

const ROUTES = join(CONTEXT, 'modules/note/note.routes.ts')

const of = (path: string, module: string) => [{ messageId: 'parent', data: { path, module } }]

tester.run('route-parent', asRule(routeParent), {
  valid: [
    { code: "router.get('/notes/:id', handle)", filename: ROUTES },
    { code: "router.get('/notes/:id/folders/:folderId', handle)", filename: ROUTES },
    { code: "deps.folder.routes.one.get('/notes', handle)", filename: ROUTES },
    { code: "const ofFolder = deps.folder.routes.one; ofFolder.get('/notes/:id', handle)", filename: ROUTES },
    { code: "router.get('/authors/:id/notes', handle)", filename: ROUTES },
    { code: "router.get('/folders', handle)", filename: ROUTES },
    { code: "router.get(path, handle)", filename: ROUTES },
    { code: "http.get('/folders/:id/notes', handle)", filename: join(CONTEXT, 'modules/note/note.module.test.ts') },
    { code: "http.get('/folders/:id/notes', handle)", filename: join(CONTEXT, 'modules/note/note.module.ts') },
    { code: "router.get('/folders/:id/notes', handle)", filename: '/repo/src/index.routes.ts' },
  ],
  invalid: [
    { code: "router.get('/folders/:folderId/notes', handle)", filename: ROUTES, errors: of('/folders/:folderId/notes', 'folder') },
    { code: 'ofWorkspace.post(`/folders/:folderId/notes`, handle)', filename: ROUTES, errors: of('/folders/:folderId/notes', 'folder') },
    { code: "router.group('/note-versions/:id')", filename: ROUTES, errors: of('/note-versions/:id', 'noteVersion') },
    { code: "router.put('/categories/:id/notes', handle)", filename: ROUTES, errors: of('/categories/:id/notes', 'category') },
    { code: "router.delete('/boxes/:id/notes', handle)", filename: ROUTES, errors: of('/boxes/:id/notes', 'box') },
  ],
})
