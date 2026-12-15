# @newt-js/ui

Angular components for a newt application's front: installed and imported, never copied into the app.

## Styles

An app picks one of the eight styles (`nova`, `vega`, `maia`, `lyra`, `mira`, `luma`, `sera`, `rhea`) in its global
styles, one of two ways.

An app without Tailwind imports the style built, Tailwind and all, in one line:

```css
@import '@newt-js/ui/styles/nova.css';
```

An app with Tailwind 4 of its own imports the style's source instead, after Tailwind, so its Tailwind builds the
components' classes too. There is then one Tailwind and one theme: the app's `bg-primary` is the components' primary.
The `@layer` line puts ng-icon's colour first, so a `text-*` class on an icon wins over it:

```css
@layer ng-icon, theme, base, components, utilities;
@import 'tailwindcss';
@import '@newt-js/ui/tailwind/nova.css';
```

Importing the built sheet into an app with Tailwind would bring a second Tailwind, with its own reset and utilities.

In an app with its own Tailwind, its `dark:` variant follows the `dark` class too, as the components' does.

Either way the page gets Tailwind's reset, its preflight (margins, headings, lists, buttons), `<body>` the theme's
background and text colour, and every element its border and outline colour. All of it is in layers, so the app's own
CSS, in none, wins over it. One rule is in no layer: `ng-icon[class*='size-']`, so that a `size-*` class on an icon
sizes it, which ng-icon's own unlayered width would otherwise prevent.

The theme is in `--ui-*` variables, light on `:root` and dark under a `dark` class (on `<html>`, say):

```css
:root {
  --ui-primary: oklch(0.55 0.2 260);
  --ui-radius: 0.5rem;
  --ui-font-sans: 'Inter', sans-serif;
}

.dark {
  --ui-primary: oklch(0.7 0.15 260);
}
```

Its components come from [zardui](https://zardui.com), MIT, © 2025 Zard: see `LICENSE.md`.
