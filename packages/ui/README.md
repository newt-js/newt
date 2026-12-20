# @newt-js/ui

React components for a newt application's app: shadcn's, in its radix-nova style, as its command line writes them.
They are installed and imported, never copied into the app.

```tsx
import { Button } from '@newt-js/ui/button'
import { Field }  from '@newt-js/ui/field'
```

Each component has its entry point, named as shadcn names it (`button`, `dropdown-menu`, `radio-group`…), with what
shadcn's file exports. The root exports nothing. The app installs what they import: `react`, `react-dom`,
`radix-ui`, `lucide-react`, `class-variance-authority` and `cn`.

## Styles

An app without Tailwind imports them built, Tailwind and all, in one line of its CSS:

```css
@import '@newt-js/ui/styles.css';
```

An app with Tailwind 4 of its own imports their source instead, after Tailwind, so its Tailwind builds the components'
classes too, with one theme for both: the app's `bg-primary` is the components' primary.

```css
@import 'tailwindcss';
@import '@newt-js/ui/tailwind.css';
```

Importing the built sheet into an app with Tailwind would bring a second Tailwind, with its own reset and utilities.

The theme is shadcn's variables, light on `:root` and dark under a `dark` class (on `<html>`, say), which the app sets
again in its own CSS:

```css
:root {
  --primary: oklch(0.55 0.2 260);
  --radius: 0.5rem;
}
```

Its font is Geist, when the page has it (`@fontsource-variable/geist`), or the system's.
