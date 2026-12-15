# @newt-js/ui

Angular components for a newt application's front: installed and imported, never copied into the app.

## Styles

One line, in the app's global styles, picks one of the eight styles (`nova`, `vega`, `maia`, `lyra`, `mira`, `luma`,
`sera`, `rhea`); the app needs no Tailwind:

```css
@import '@newt-js/ui/styles/nova.css';
```

Its rules are in layers, Tailwind's, so the app's own CSS wins. The theme is in `--ui-*` variables, light on `:root`
and dark under a `dark` class (on `<html>`, say):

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
