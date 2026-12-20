/** What a request puts after `?`: a value left undefined is left out. */
export type QueryParams = Record<string, string | number | boolean | undefined>

/** What newt's backend answers when a request fails: the message, the error's code and, for an input that is not valid, its issues. */
export type ErrorBody = {
  error: string
  code?: string
  issues?: { path: (string | number)[], message: string }[]
}

/** What was wrong with one field of what was sent: `field` is its path, `address.city`. */
export type FieldIssue = {
  field: string
  message: string
}

/**
 * A failed request: the backend's status, message and error `code`. Status 0 is no answer at all. When the input
 * was not valid (400, code `validation`), `issues` says what was wrong with which field.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
    readonly issues: FieldIssue[] = [],
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/**
 * What every API client shares: the base URL, query params, JSON in and out, and a failed answer turned into
 * an `ApiError`. A client only says its `path` and which requests it makes.
 */
export abstract class Requester {

  /**
   * Where every client's path starts: the app sets its context's API (`siteOfPage().api`) when it starts. A subclass that
   * gives its own is read instead, for the clients of another context's API the app mounts: auth's screens.
   */
  static baseUrl = '/api'

  /** Called when the backend says there is no session (401), wherever the request came from. */
  static onUnauthorized: (() => void) | null = null

  /** Called when the backend refuses a request (403), wherever it came from. */
  static onForbidden: ((error: ApiError) => void) | null = null

  /** The client's part of the URL, after the base: `/clients`. */
  protected abstract readonly path: string

  protected get<T>(path: string, params: QueryParams = {}): Promise<T> {
    return this.call<T>('GET', withQuery(path, params))
  }

  /** With `headers` of its own, such as an `Idempotency-Key`. */
  protected post<T>(path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
    return this.call<T>('POST', path, body, headers)
  }

  protected put<T>(path: string, body?: unknown): Promise<T> {
    return this.call<T>('PUT', path, body)
  }

  protected patch<T>(path: string, body?: unknown): Promise<T> {
    return this.call<T>('PATCH', path, body)
  }

  protected delete<T>(path: string): Promise<T> {
    return this.call<T>('DELETE', path)
  }

  private call<T>(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
    return send<T>(method, `${(this.constructor as typeof Requester).baseUrl}${this.path}${path}`, body, headers)
  }
}

/** A URL with its query: a value left undefined is left out. */
export function withQuery(url: string, params: QueryParams = {}): string {
  const query = new URLSearchParams(Object.entries(params).flatMap(([key, value]) => value === undefined ? [] : [[key, String(value)]]))
  return query.size ? `${url}?${query}` : url
}

/**
 * One request to newt's backend, a `Requester`'s or an `apiClient`'s: JSON in and out, the browser's cookies sent, and a
 * failed answer an `ApiError`, which `Requester.onUnauthorized` and `onForbidden` hear first on a 401 or a 403.
 */
export async function send<T>(method: string, url: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
  const hasBody = body !== undefined
  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: { ...hasBody ? { 'content-type': 'application/json' } : {}, ...headers },
      ...hasBody ? { body: JSON.stringify(body) } : {},
      credentials: 'include',
    })
  } catch (error) {
    throw new ApiError(0, error instanceof Error ? error.message : 'Request failed')
  }
  if (response.ok) return (response.status === 204 ? undefined : await response.json()) as T
  const failed = await response.json().catch(() => null) as Partial<ErrorBody> | null
  const issues = Array.isArray(failed?.issues) ? failed.issues : []
  const error = new ApiError(
    response.status,
    failed?.error || response.statusText || `Request failed (${response.status})`,
    failed?.code,
    // Each issue as zod writes it (`path` and `message`), keyed by its field.
    issues.flatMap(({ path, message }) => Array.isArray(path) && typeof message === 'string' ? [{ field: path.map(String).join('.'), message }] : []),
  )
  if (response.status === 401) Requester.onUnauthorized?.()
  if (response.status === 403) Requester.onForbidden?.(error)
  throw error
}
