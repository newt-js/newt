# @newt-js/react

`@newt-js/client` in a React frontend. Its components are the project's: it brings none, and newt's lint keeps an
app from styling the ones it chooses.

- `useValue` reads a signal in render and repaints the component when, and only when, it changes.
- `Provide` gives the components below it their own instances of some services, alive as long as it is;
  `useService(Service)` hands a component the one from the closest `Provide` above, or the app's.
- `Router` goes around the app once, with `basename` where the backend serves it (`/backoffice`): routes come from
  `react-router` (`Routes`, `Route`, `Outlet`, `useParams`). `useQueryParam('status')` reads one query param and
  changes it: what a person chose to look at (a tab, a filter, a search) lives in the address, so it can be
  shared, kept and gone back to. An app depends on `react-router` itself.
- `Guard` keeps the routes inside it for those a signal allows (`true`), sends the rest to `otherwise` with
  `?next=`, and shows nothing while it is not known (`null`).
- `useFormField(form, 'name')` gives a control one field of a `FormStore`: its value, how to change it, and its error.
