import { endpoint }     from '@newt-js/core/http'
import { group }        from '@newt-js/core/http'
import { afterEach }    from 'bun:test'
import { describe }     from 'bun:test'
import { expect }       from 'bun:test'
import { expectTypeOf } from 'bun:test'
import { test }         from 'bun:test'
import { z }            from 'zod'
// --------------------------------------------------------
import { apiClient }    from './api-client'
import { ApiError }     from './http'
import { Requester }    from './http'

type Note = { id: string, title: string }

/** An API as a context declares it: the client takes only its type. */
const notesApi = () => [
  endpoint.get('/notes', { query: z.object({ q: z.string().optional(), size: z.number().optional() }), handler: (): Note[] => [] }),
  endpoint.post('/notes', { body: z.object({ title: z.string() }), status: 201, handler: ({ body }): Note => ({ id: '1', ...body }) }),
  endpoint.get('/notes/:id', { handler: ({ params }): Note => ({ id: params.id, title: '' }) }),
  endpoint.patch('/notes/:id', { body: z.object({ title: z.string().optional() }), handler: ({ params }): Note => ({ id: params.id, title: '' }) }),
  endpoint.delete('/notes/:id', { handler: () => undefined }),
  endpoint.get('/notes/:noteId/labels/:labelId', { handler: () => 'label' }),
  endpoint.get('/note-sessions/current', { handler: () => null }),
  endpoint.get('/note-sessions/start', { public: true, handler: () => new Response(null, { status: 302 }) }),
  endpoint.get('/note-sessions/back', { handler: ({ request }): Response | Note => (request.url ? { id: '1', title: '' } : new Response(null, { status: 302 })) }),
  endpoint.get('/notes/search', { query: z.object({ tags: z.array(z.string()).optional(), by: z.object({ id: z.string() }).optional(), q: z.string() }), handler: (): Note[] => [] }),
]
type NotesApi = ReturnType<typeof notesApi>

/** A module that hangs its endpoints from another's groups: its collection and its item. */
const notes = { collection: group('/notes'), item: group('/notes/:noteId') }
const commentsApi = () => [
  notes.collection.get('/tags', { handler: () => ['tag'] }),
  notes.item.get('/comments', { query: z.object({ size: z.number().optional() }), handler: ({ params }) => [{ note: params.noteId }] }),
  notes.item.post('/comments/:commentId/replies', { body: z.object({ text: z.string() }), handler: ({ params }) => ({ note: params.noteId, comment: params.commentId }) }),
]
const comments = apiClient<ReturnType<typeof commentsApi>>('/api')

const originalFetch = globalThis.fetch
const calls: { url: string, method: string | undefined, body: unknown }[] = []

function answer(response: () => Response) {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method, body: init?.body })
    return response()
  }) as typeof fetch
}

afterEach(() => {
  globalThis.fetch = originalFetch
  calls.length = 0
})

const api = apiClient<NotesApi>('/api')

describe('apiClient', () => {
  test('builds the URL from the path called, its params and its query', async () => {
    answer(() => Response.json({}))

    await api.notes.get({ query: { q: 'a b', size: 10 } })
    await api.notes('a/1').patch({ body: { title: 'One' } })
    await api.notes(7).labels('x').get()
    await api['note-sessions'].current.get()

    expect(calls).toEqual([
      { url: '/api/notes?q=a+b&size=10', method: 'GET', body: undefined },
      { url: '/api/notes/a%2F1', method: 'PATCH', body: '{"title":"One"}' },
      { url: '/api/notes/7/labels/x', method: 'GET', body: undefined },
      { url: '/api/note-sessions/current', method: 'GET', body: undefined },
    ])
  })

  test('answers what the backend answered, nothing for a 204, and a failed request as an ApiError with its issues', async () => {
    answer(() => Response.json({ id: '1', title: 'One' }, { status: 201 }))
    expect(await api.notes.post({ body: { title: 'One' } })).toEqual({ id: '1', title: 'One' })
    answer(() => new Response(null, { status: 204 }))
    expect(await api.notes(1).delete()).toBeUndefined()
    answer(() => Response.json({ error: 'The input is not valid', code: 'validation', issues: [{ path: ['title'], message: 'Too short' }] }, { status: 400 }))
    const failed = await api.notes.post({ body: { title: '' } }).catch((error: unknown) => error)
    expect(failed).toBeInstanceOf(ApiError)
    expect(failed).toMatchObject({ status: 400, code: 'validation', issues: [{ field: 'title', message: 'Too short' }] })
  })

  test("calls Requester's hooks on a 401 and a 403, as a Requester's own requests do", async () => {
    const heard: string[] = []
    Requester.onUnauthorized = () => heard.push('401')
    Requester.onForbidden = error => heard.push(`403 ${error.code}`)
    try {
      answer(() => Response.json({ error: 'Sign in first', code: 'not_signed_in' }, { status: 401 }))
      await api.notes.get().catch(() => undefined)
      answer(() => Response.json({ error: 'Not yours', code: 'note.forbidden' }, { status: 403 }))
      await api.notes(1).delete().catch(() => undefined)
    } finally {
      Requester.onUnauthorized = null
      Requester.onForbidden = null
    }
    expect(heard).toEqual(['401', '403 note.forbidden'])
  })

  test("follows a group's endpoints under its path, and their params", async () => {
    answer(() => Response.json({}))

    await comments.notes.tags.get()
    await comments.notes(1).comments.get({ query: { size: 5 } })
    await comments.notes('n').comments('c').replies.post({ body: { text: 'hi' } })

    expect(calls.map(each => `${each.method} ${each.url}`)).toEqual(['GET /api/notes/tags', 'GET /api/notes/1/comments?size=5', 'POST /api/notes/n/comments/c/replies'])
    expectTypeOf(comments.notes.tags.get).returns.toEqualTypeOf<Promise<string[]>>()
    expectTypeOf(comments.notes(1).comments('c').replies.post).returns.toEqualTypeOf<Promise<{ note: string, comment: string }>>()
  })

  test('is no promise: awaiting a path does not send it', async () => {
    answer(() => Response.json({}))
    expect(typeof await api.notes).toBe('function')
    expect(`${api.notes(1).labels}`).toBe('/api/notes/1/labels')
    expect(String(api.notes)).toBe('/api/notes')
    expect(calls).toEqual([])
  })

  // Never run: what it checks is its types.
  test('types each request from the API: its paths, methods, params, query, body and answer', () => {
    const unsent = () => {
      expectTypeOf(api.notes.get).returns.toEqualTypeOf<Promise<Note[]>>()
      expectTypeOf(api.notes(1).patch).returns.toEqualTypeOf<Promise<Note>>()
      expectTypeOf(api.notes(1).delete).returns.toEqualTypeOf<Promise<undefined>>()
      expectTypeOf(api['note-sessions'].current.get).returns.toEqualTypeOf<Promise<null>>()
      // @ts-expect-error: a body is required
      void api.notes.post()
      // @ts-expect-error: its title is a string
      void api.notes.post({ body: { title: 1 } })
      // @ts-expect-error: GET /notes has no body
      void api.notes.get({ body: {} })
      // @ts-expect-error: no PUT /notes
      void api.notes.put
      // @ts-expect-error: no GET /notes/:id/labels
      void api.notes(1).labels.get
      // @ts-expect-error: GET /note-sessions/start answers a Response of its own, a redirect: no client calls it
      void api['note-sessions'].start
      // A Response it may answer is not what the client gets.
      expectTypeOf(api['note-sessions'].back.get).returns.toEqualTypeOf<Promise<Note>>()
      void api.notes.search.get({ query: { q: 'a' } })
      // @ts-expect-error: a URL's query carries no arrays
      void api.notes.search.get({ query: { q: 'a', tags: ['x'] } })
      // @ts-expect-error: nor objects
      void api.notes.search.get({ query: { q: 'a', by: { id: '1' } } })
      // @ts-expect-error: its q is required
      void api.notes.search.get({ query: {} })
    }
    expect(unsent).toBeFunction()
  })
})
