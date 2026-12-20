---
title: React components
description: Install @newt-js/ui, add its styles in one line and theme it.
sidebar:
  order: 6
---

`@newt-js/ui` is a library of React components for an app newt serves (see [Serving an app](/guides/app/)). Its components are [shadcn](https://ui.shadcn.com)'s, in its radix-nova style, as shadcn's command line writes them, under the MIT license, and newt maintains them. You install the package and import its components. You never copy them into your app.

It needs React 19.

## Install

```sh
bun add @newt-js/ui radix-ui lucide-react class-variance-authority cn
```

A React app already has `react` and `react-dom`. Those six are what the components import, and the package leaves them to your app, so it has one copy of each.

## Styles in one line

Import the styles into your global stylesheet:

```css title="src/styles.css"
@import '@newt-js/ui/styles.css';
```

That is all. The file is built already, Tailwind and all, so your app needs no Tailwind.

The file brings Tailwind's reset, its preflight: it clears the browser's margins and the default look of headings, lists and buttons. It also gives `<body>` the theme's background and text color, and every element the theme's border color.

All of it sits inside CSS layers (`@layer`). CSS outside any layer always wins over CSS in a layer, so your own styles win over the components' without `!important`.

There is one style, shadcn's nova. Colors and corners change through the theme, not through another file.

## Theming

The theme is shadcn's CSS variables. To change one, set it again in your stylesheet, after the import:

```css title="src/styles.css"
@import '@newt-js/ui/styles.css';

:root {
  --primary: oklch(0.55 0.2 260);
  --primary-foreground: oklch(0.985 0 0);
  --radius: 0.5rem;
}
```

| Variable | What it is |
|---|---|
| `--radius` | The base radius. Smaller and larger corners are worked out from it. |
| `--background`, `--foreground` | The page and its text. |
| `--card`, `--card-foreground` | Cards, and their text. |
| `--popover`, `--popover-foreground` | Popovers, menus and selects, and their text. |
| `--primary`, `--primary-foreground` | The main action, such as a default button, and its text. |
| `--secondary`, `--secondary-foreground` | Secondary actions, and their text. |
| `--muted`, `--muted-foreground` | Quiet backgrounds, and quiet text such as descriptions. |
| `--accent`, `--accent-foreground` | What is hovered or selected in a list or a menu, and its text. |
| `--destructive` | Actions that delete or cannot be undone, and errors. |
| `--border` | Borders. |
| `--input` | The border of form controls. |
| `--ring` | The focus ring. |
| `--chart-1` to `--chart-5` | The colors of charts. |
| `--sidebar`, `--sidebar-foreground`, `--sidebar-primary`, `--sidebar-primary-foreground`, `--sidebar-accent`, `--sidebar-accent-foreground`, `--sidebar-border`, `--sidebar-ring` | The same roles, inside a sidebar. |

Colors are written in `oklch()`, but any CSS color works. The font is Geist when the page has it (`@fontsource-variable/geist`), or the system's.

### Light and dark

Every color has a light value and a dark one. The light values are on `:root`. The dark ones apply under the class `dark`, usually on `<html>`. To change the dark theme, set the variables under `.dark`:

```css title="src/styles.css"
.dark {
  --primary: oklch(0.75 0.15 260);
  --primary-foreground: oklch(0.205 0 0);
}
```

The radius is the same in both. Your app puts the `dark` class on `<html>` itself, when the person picks the dark theme or the system prefers it.

## An app that uses Tailwind

If your app has Tailwind 4 of its own, import the components' source instead of the built file. Put these two lines in your global stylesheet, in this order:

```css title="src/styles.css"
@import 'tailwindcss';
@import '@newt-js/ui/tailwind.css';
```

- Your Tailwind builds the components' classes too. There is one Tailwind and one theme: `bg-primary` in your components is the same `--primary` newt's components use.
- Your `dark:` variant follows the `dark` class, as the components' does.

Which way to take:

- No Tailwind in your app: the built file, `@newt-js/ui/styles.css`.
- Tailwind 4 in your app: the source, `@newt-js/ui/tailwind.css`. The built file would bring a second Tailwind, with its own reset and its own utilities.

## Use them

Each component has its own entry point, named as shadcn names it. Import the component from there:

```tsx
import { Button } from '@newt-js/ui/button'
```

The package's root, `@newt-js/ui`, exports nothing, so your app only takes the components it imports.

Each entry point exports what shadcn's file exports, under shadcn's names: `@newt-js/ui/dialog` gives `Dialog`, `DialogTrigger`, `DialogContent` and the rest of its parts, `@newt-js/ui/button` gives `Button` and `buttonVariants`. Their props are shadcn's, so shadcn's documentation is theirs:

- `variant` and `size` choose a look: `<Button variant="outline" size="sm">`.
- `asChild` gives the look to its child instead of an element of its own: `<Button asChild><a href="/tasks">Tasks</a></Button>`.
- What opens and closes is Radix's: `open` and `onOpenChange` to control it, or neither and it keeps its own.
- `className` adds classes to any part.

### A button that opens a dialog

A dialog is its trigger and its content. `DialogClose` closes it:

```tsx title="src/tasks/delete-task.tsx"
import { Button }            from '@newt-js/ui/button'
import { Dialog }            from '@newt-js/ui/dialog'
import { DialogClose }       from '@newt-js/ui/dialog'
import { DialogContent }     from '@newt-js/ui/dialog'
import { DialogDescription } from '@newt-js/ui/dialog'
import { DialogFooter }      from '@newt-js/ui/dialog'
import { DialogHeader }      from '@newt-js/ui/dialog'
import { DialogTitle }       from '@newt-js/ui/dialog'
import { DialogTrigger }     from '@newt-js/ui/dialog'

export function DeleteTask({ onDelete }: { onDelete: () => void }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm">Delete</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this task?</DialogTitle>
          <DialogDescription>You cannot undo this.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="destructive" onClick={onDelete}>Delete</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
```

### A menu

A trigger and the menu it opens:

```tsx title="src/tasks/task-actions.tsx"
import { Button }              from '@newt-js/ui/button'
import { DropdownMenu }        from '@newt-js/ui/dropdown-menu'
import { DropdownMenuContent } from '@newt-js/ui/dropdown-menu'
import { DropdownMenuItem }    from '@newt-js/ui/dropdown-menu'
import { DropdownMenuTrigger } from '@newt-js/ui/dropdown-menu'

export function TaskActions({ onEdit, onArchive }: { onEdit: () => void, onArchive: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">Actions</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
        <DropdownMenuItem onSelect={onArchive}>Archive</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
```

### A form

`Field` lays out a label, a control, its description and its error. `fieldErrors` of [`@newt-js/client`](/reference/client/#fielderrors) gives the errors of an `ApiError` by field:

```tsx title="src/tasks/new-task.tsx"
import { Button }     from '@newt-js/ui/button'
import { Field }      from '@newt-js/ui/field'
import { FieldError } from '@newt-js/ui/field'
import { FieldLabel } from '@newt-js/ui/field'
import { Input }      from '@newt-js/ui/input'

export function NewTask({ errors, onSave }: { errors: Record<string, string>, onSave: (title: string) => void }) {
  return (
    <form onSubmit={event => {
      event.preventDefault()
      onSave(String(new FormData(event.currentTarget).get('title')))
    }}>
      <Field data-invalid={!!errors.title}>
        <FieldLabel htmlFor="title">Title</FieldLabel>
        <Input id="title" name="title" aria-invalid={!!errors.title} />
        <FieldError>{errors.title}</FieldError>
      </Field>
      <Button type="submit">Save</Button>
    </form>
  )
}
```

## Every component

See [React components](/reference/ui/) in the reference: each component, grouped by kind, with what to import.
