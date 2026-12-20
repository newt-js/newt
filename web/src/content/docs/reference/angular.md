---
title: "@newt-js/angular"
description: What an Angular app uses to talk to its newt backend.
sidebar:
  order: 2.8
---

`@newt-js/angular` is what an Angular app uses to talk to its context's API. It has no dependencies, and is published built, one ES module with its `.d.ts`, since Angular's builder never compiles another package's TypeScript. How an app is served is in [Serving an app](/guides/app/); its components are [`@newt-js/ui`](/guides/ui/).

```sh
bun add @newt-js/angular
```

## apiClient

`apiClient<API>(baseUrl)` is a client of a context's API, typed from the type its `<context>.api.ts` gives (see [The context's API](/concepts/http/#the-contexts-api)). The app imports that type alone, `import type`, never the server's code. Path segments are properties, a param is a call with its value, and the method is the request:

```ts
import type { TasksApi } from '../../../tasks.api'

const api = apiClient<TasksApi>(siteOfPage().api)
const page = await api.tasks.get({ query: { size: 20 } })       // GET /tasks?size=20
const task = await api.tasks(id).get()                         // GET /tasks/:id
await api.tasks.post({ body: { name: 'Write the docs' } })     // POST /tasks
```

- Each request takes `{ query, body, headers }`: `query` and `body` as its endpoint's schemas take them, required when they are, and its answer typed as its handler's.
- An endpoint that answers a `Response` of its own (a redirect) is not in the client.
- A failed request is an [`ApiError`](#apierror), as `Requester`'s. `Requester.onUnauthorized` and `onForbidden` hear its 401s and 403s too.
- `ApiClient<API>` is the client's type: give it to an `InjectionToken`, and derive the DTOs from it, `Awaited<ReturnType<ReturnType<ApiClient<TasksApi>['tasks']>['get']>>`.
- The API's type brings the backend's files into the app's compilation: its `tsconfig.json` takes `"types": ["bun"]`, `ESNext` in its `lib`, and, with `importHelpers`, `"paths": { "tslib": ["./node_modules/tslib"] }`.

## Requester

What an API client written by hand extends, for an API with no type of its own to call it by, such as `@newt-js/auth`'s. It says its `path` and one method per request, with `this.get(path, params)`, `this.post(path, body, headers)`, `this.put`, `this.patch` and `this.delete`. It sends and reads JSON, leaves out a query param that is `undefined`, sends the cookies, and turns a failed answer into an `ApiError`.

```ts
@Injectable({ providedIn: 'root' })
export class TaskRequests extends Requester {

  protected readonly path = '/tasks'

  list(params: { status?: string | undefined, cursor?: string | undefined }) {
    return this.get<Page<TaskDTO>>('', params)
  }

}
```

- `Requester.baseUrl`: where every path starts, `/api` unless told. The app sets it when it starts, `Requester.baseUrl = siteOfPage().api`. A subclass that gives its own, `static override baseUrl = '/auth/api'`, calls another context's API.
- `Requester.onUnauthorized`: called on every 401, of a `Requester` or of an `apiClient`.
- `Requester.onForbidden`: called with the `ApiError` of every 403, of a `Requester` or of an `apiClient`.

## ApiError

A failed request: `status`, `message` and the backend's `code`, such as `task.not_found`. Status `0` is no answer at all. When the input was not valid (400, code `validation`), `issues` says what was wrong with which field, each `{ field, message }`, `field` its path as `address.city`.

## fieldErrors

`fieldErrors(error, shown)` says why a form was not taken, by field: each issue of an `ApiError` on the field of the form that shows it, as `shown` maps the API's fields to the form's (`{ 'redirectUris.0': 'redirectUri' }`). An issue on a field the form does not show, or the error's message when there are no issues, goes on the form as a whole, `''`.

```ts
// The API refused it with issues on `name` and on `slug`, which the form does not show.
const errors = fieldErrors(error, { name: 'name' })
// { name: 'Required', '': 'Taken' }
```

## siteOfPage

`siteOfPage()` is where the app is and where its API is, `{ app, api }`, as the backend says in the page, `<meta name="newt:app">` and `<meta name="newt:api">`. Without them, the root `''` and `/api`.

## Page

`Page<DTO>` is a page of a list as newt's backend answers it: `items`, `nextCursor` while there are more, and sometimes `total`.
