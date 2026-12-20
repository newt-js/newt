# @newt-js/angular

What an Angular app of a newt application talks to its backend with. It has no dependencies, Angular's neither:

- `apiClient<API>(baseUrl)`: a client of a context's API, typed from the API's type alone (`import type`), never its
  code. Path segments are properties, a param is a call with its value, and the method is the request:
  `api.contacts.get({ query })` is GET /contacts, `api.contacts(id).patch({ body })` PATCH /contacts/:id. Query,
  body and answer are typed by the API's endpoints; an endpoint that answers a `Response` of its own (a redirect) is
  not in it. A failed request is an `ApiError`, as below.
- `Requester`: what an API client written by hand extends. It says its `path` and its requests (`this.get`, `this.post`…), and
  gets JSON in and out, query params and a failed answer turned into an `ApiError` (`status`, `message`, `code`;
  status 0 is no answer; for an input that is not valid, `issues`, by field). `Requester.baseUrl` is the context's
  API, set when the app starts; `onUnauthorized` and `onForbidden` hear every 401 and 403, an `apiClient`'s too.
- `fieldErrors(error, shown)`: why a form was not taken, by field: each of an `ApiError`'s issues on the field of the
  form that shows it, and the rest, or the message, on the form as a whole (`''`).
- `siteOfPage()`: where the app is and where its API is, as the backend says in the page (`<meta name="newt:app">`
  and `<meta name="newt:api">`).
- `Page`: a page of a list, as newt's backend answers it (`items`, `nextCursor`, `total`).

It is published built, one ES module and its `.d.ts`, since Angular's builder never compiles another package's
TypeScript.

```ts
// main.ts
Requester.baseUrl = siteOfPage().api
```

```ts
// ws's app (src/contexts/ws/app/services/api/api.ts): its context's API, by its type, from src/contexts/ws/ws.api.ts
import type { WsApi } from '../../../ws.api'
const api = apiClient<WsApi>(siteOfPage().api)
const page = await api.contacts.get({ query: { q } })
```
