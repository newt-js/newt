# @newt-js/html

JSX that paints HTML on the server, for the pages of a newt application: no React, no virtual DOM.

```tsx
/** tsconfig: "jsx": "react-jsx", "jsxImportSource": "@newt-js/html" */
import { render } from '@newt-js/html'

const html = await render(<td class="name">{contact.name}</td>)
// '<td class="name">Ana &lt;b&gt;</td>' when the name is 'Ana <b>'
```

- Every element is a `Promise<Html>`, so a component may be `async` and read what it shows.
- Text and attribute values are escaped; only `Html` passes as it is.
- `null`, `undefined`, `true` and `false` paint nothing; lists paint each of their items.
- The text of `<style>` and `<script>` goes as written, the CSS and the JavaScript the page's author wrote; only a
  closing tag of its own inside is broken, so no text can end it early.
- `<html>` is a whole page, and comes with its `<!DOCTYPE html>`.
