# @newt-js/ui-basecoat

[Basecoat](https://basecoatui.com) as components, for the pages of a newt application. A page composes them and never
writes a class, a style nor an element of its own: how it looks is the kit's, and only this package knows Basecoat.

```tsx
import { Button, Card, Inline, Input, Table } from '@newt-js/ui-basecoat'

<Card title="Contactos" actions={<Button {...on('click', creating.open)}>Nuevo contacto</Button>}>
  <Input type="search" bind="search" label="Buscar contactos" />
  <Table head={['Nombre', 'Tipo']}><ContactRows /></Table>
</Card>
```

- `pagesAt(folder, prefix, { ui: basecoat })` serves its stylesheet: Basecoat's, then the kit's own, before the CSS of
  the context's own components in `components/ui/`.
- A context's own component reads the theme by the kit's names, `--ui-color-primary`, `--ui-radius-md`…, never
  Basecoat's: changing the kit changes nothing of the app.
- Every component passes Datastar's and ARIA's attributes on to its element, and nothing else.
- A control binds its signal in the value of `data-bind`, where HTML keeps its case: `bind="createContact.name"`.

| To… | Use |
|---|---|
| put things one under another, side by side, in columns | `Stack`, `Inline`, `Grid` |
| center a page's content | `Page` |
| say something | `Heading`, `Text`, `Badge`, `VisuallyHidden` |
| group a part of a page | `Card` |
| list things | `Table`, `TableBody`, `Row`, `Cell` |
| ask for something | `Field`, `Input`, `Select`, `Switch`, `Button` |
| ask in a modal | `dialog()`, `Dialog` |

Basecoat is MIT, © Ronan Berder.
