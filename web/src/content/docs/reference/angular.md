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

## Requester

What every API client extends. It says its `path` and one method per request, with `this.get(path, params)`, `this.post(path, body, headers)`, `this.put`, `this.patch` and `this.delete`. It sends and reads JSON, leaves out a query param that is `undefined`, sends the cookies, and turns a failed answer into an `ApiError`.

```ts
@Injectable({ providedIn: 'root' })
export class TasksApi extends Requester {

  protected readonly path = '/tasks'

  list(params: { status?: string | undefined, cursor?: string | undefined }) {
    return this.get<Page<TaskDTO>>('', params)
  }

}
```

- `Requester.baseUrl`: where every path starts, `/api` unless told. The app sets it when it starts, `Requester.baseUrl = siteOfPage().api`. A subclass that gives its own, `static override baseUrl = '/auth/api'`, calls another context's API.
- `Requester.onUnauthorized`: called on every 401, wherever the request came from.
- `Requester.onForbidden`: called with the `ApiError` of every 403.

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
