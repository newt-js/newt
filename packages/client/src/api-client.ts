import type { QueryParams } from './http'
import { send }             from './http'
import { withQuery }        from './http'

/** An endpoint of a context's API, as `endpoint` of `@newt-js/core/http` types it: only what a client reads of it. */
type AnyEndpoint = { method: string, path: string, types?: { query: unknown, body: unknown, output: unknown } }

/** An endpoint as the client walks it: the rest of its path, and what crosses it. */
type Step = { method: string, path: string, query: unknown, body: unknown, output: unknown }

/** The endpoints an API's type has that answer JSON: one whose handler answers a `Response` of its own is not called by a client. */
type StepsOf<API> = API extends readonly (infer Each)[] ? Each extends AnyEndpoint ? ToStep<Each> : never : never

type ToStep<Each extends AnyEndpoint> = NonNullable<Each['types']> extends { query: infer Query, body: infer Body, output: infer Output }
  ? [Output] extends [Response] ? never : { method: Each['method'], path: Each['path'], query: UrlQuery<Query>, body: Body, output: Exclude<Output, Response> }
  : never

/** What a URL's query carries of a query: its values that are text, numbers or booleans, each optional as it was. */
type UrlQuery<Query> = [Query] extends [undefined] ? undefined : { [Key in keyof Query]: Extract<Query[Key], string | number | boolean | undefined> }

/** The first segment of a path: `contacts` of `/contacts/:id`. */
type Head<Path> = Path extends `/${infer First}/${string}` ? First : Path extends `/${infer First}` ? First : never

/** A path without its first segment: `/:id` of `/contacts/:id`, `''` of `/contacts`. */
type Tail<Path> = Path extends `/${string}/${infer Rest}` ? `/${Rest}` : ''

/** The steps under a first segment, with the rest of their paths. */
type Under<Steps, Segment extends string> = Steps extends Step
  ? Steps['path'] extends `/${Segment}` | `/${Segment}/${string}` ? Omit<Steps, 'path'> & { path: Tail<Steps['path']> } : never
  : never

/** What a request sends: its query and its body, each required when the endpoint needs it, and headers of its own. */
type Field<Name extends string, Value> = [Value] extends [undefined] ? {} : {} extends Value ? { [_ in Name]?: Value } : { [_ in Name]: Value }
type Input<Each extends Step> = Field<'query', Each['query']> & Field<'body', Each['body']> & { headers?: Record<string, string> }

/** The request of an endpoint: its input, optional when nothing in it is required, and the answer it gives. */
type Call<Each extends Step> = {} extends Input<Each>
  ? (input?: Input<Each>) => Promise<Each['output']>
  : (input: Input<Each>) => Promise<Each['output']>

/** The requests at a path itself, one per method: `get`, `post`, `patch`… */
type Verbs<Steps> = { [Each in Steps & Step as Each['path'] extends '' ? Lowercase<Each['method']> : never]: Call<Each> }

/** The segments under a path that are words: each a node of its own. */
type Words<Steps> = { [Segment in Head<(Steps & Step)['path']> as Segment extends `:${string}` ? never : Segment]: Node<Under<Steps, Segment>> }

/** A segment that is a param is called with its value: `contacts(id)`. */
type Param<Steps> = [Extract<Head<(Steps & Step)['path']>, `:${string}`>] extends [never]
  ? {}
  : (value: string | number) => Node<Under<Steps, `:${string}`>>

/** A path of the API: its requests, the segments under it, and, if one under it is a param, a call with its value. */
type Node<Steps> = Verbs<Steps> & Words<Steps> & Param<Steps>

/**
 * A client of a context's API, typed from the API's type alone: its paths are properties, a param a call, and the
 * method the request. `api.contacts.get({ query })` is GET /contacts, `api.contacts(id).patch({ body })`
 * PATCH /contacts/:id. A failed request is an `ApiError`, as `Requester`'s.
 */
export type ApiClient<API> = Node<StepsOf<API>>

const METHODS = new Set(['get', 'post', 'put', 'patch', 'delete'])

type Sent = { query?: QueryParams, body?: unknown, headers?: Record<string, string> }

/**
 * The client of the API at `baseUrl` (`siteOfPage().api`), whose type it takes and nothing else: the app imports
 * the API's type, never its code, and the URL is built from what is called.
 *
 * ```ts
 * import type { WsApi } from '../../../ws.api'
 * const api = apiClient<WsApi>(siteOfPage().api)
 * await api.contacts(id).patch({ body: { name } })
 * ```
 */
export function apiClient<API>(baseUrl: string): ApiClient<API> {
  return at(baseUrl) as ApiClient<API>
}

/** The node at a URL: a method sends to it, a property is a segment under it, a call a param's value. */
function at(url: string): unknown {
  // A function, so that the proxy can be called.
  return new Proxy(() => {}, {
    get: (_, key) => {
      // Written as text, its URL: `${api.contacts}` is …/contacts.
      if (key === Symbol.toPrimitive || key === 'toString') return () => url
      // Neither a promise nor anything else that looks for a property of its own: only words are segments.
      if (typeof key !== 'string' || key === 'then') return undefined
      if (METHODS.has(key)) {
        return ({ query, body, headers }: Sent = {}) => send(key.toUpperCase(), withQuery(url, query), body, headers)
      }
      return at(`${url}/${key}`)
    },
    apply: (_, __, [value]: [string | number]) => at(`${url}/${encodeURIComponent(String(value))}`),
  })
}
