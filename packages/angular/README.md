# @newt-js/angular

What an Angular app of a newt application talks to its backend with. It has no dependencies, Angular's neither:

- `Requester`: what every API client extends. It says its `path` and its requests (`this.get`, `this.post`…), and
  gets JSON in and out, query params and a failed answer turned into an `ApiError` (`status`, `message`, `code`;
  status 0 is no answer; for an input that is not valid, `issues`, by field). `Requester.baseUrl` is the context's
  API, set when the app starts; `onUnauthorized` and `onForbidden` hear every 401 and 403.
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
