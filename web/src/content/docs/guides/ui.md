---
title: Angular components
description: Install @newt-js/ui, add its styles in one line, pick a style and theme it.
sidebar:
  order: 6
---

`@newt-js/ui` is a library of Angular components for an app newt serves (see [Serving an app](/guides/app/)). Its components come from [zardui](https://www.zardui.com), under the MIT license, and newt maintains them. You install the package and import its components. You never copy them into your app.

It needs Angular 22.

## Install

```sh
bun add @newt-js/ui @angular/cdk @ng-icons/core @ng-icons/lucide class-variance-authority clsx tailwind-merge
```

An Angular app already has `@angular/core`, `@angular/common`, `@angular/platform-browser` and `rxjs`.

Some components need one more package. Install it only if you use them:

| Package | Needed by |
|---|---|
| `@angular/forms` | The form controls: `input`, `textarea`, `select`, `checkbox`, `switch`, `radio-group`, `slider`, `toggle`, `toggle-group`, `combobox`, `command`, `calendar`, `date-picker`, `color-picker`, `input-otp`, `questionnaire` |
| `@angular/router` | `breadcrumb` |
| `@tanstack/angular-table` | `data-table` |
| `embla-carousel`, `embla-carousel-angular`, `embla-carousel-autoplay`, `embla-carousel-class-names`, `embla-carousel-wheel-gestures` | `carousel` |
| `ngx-sonner` | `sonner` |

Then give the app its providers:

```ts title="src/app/app.config.ts"
import type { ApplicationConfig } from '@angular/core'
import { provideUi }              from '@newt-js/ui/core'
import { provideUiI18n }          from '@newt-js/ui/core'

export const appConfig: ApplicationConfig = {
  providers: [provideUi(), provideUiI18n('en-US')],
}
```

- `provideUi()` adds the event modifiers the components use in their templates, such as `(click.stop)` and `(input.debounce.300)`. Your templates can use them too.
- `provideUiI18n()` sets the language of the texts the components write themselves, such as the calendar's. It takes `'en-US'`, `'es-ES'`, `'fr-FR'`, `'de-DE'`, `'it-IT'`, `'pt-BR'` or `'pt-PT'`.

## Styles in one line

Import one style into your global stylesheet:

```css title="src/styles.css"
@import '@newt-js/ui/styles/nova.css';
```

Or list it in `angular.json`:

```json title="angular.json"
"styles": ["@newt-js/ui/styles/nova.css", "src/styles.css"]
```

That is all. The file is built already, so your app needs no Tailwind.

The file brings Tailwind's reset, its preflight: it clears the browser's margins and the default look of headings, lists and buttons. It also gives `<body>` the theme's background and text color, and every element the theme's border color.

All of it sits inside CSS layers (`@layer`). CSS outside any layer always wins over CSS in a layer, so your own styles win over the components' without `!important`. One rule is outside: `ng-icon[class*='size-']`, so that a `size-*` class on an icon sizes it.

## Choose a style

There are eight styles. They change spacing, corners, density and type. They never change a component's inputs.

`nova` is the default. The others are `vega`, `maia`, `lyra`, `mira`, `luma`, `sera` and `rhea`. To change, change the file name:

```css title="src/styles.css"
@import '@newt-js/ui/styles/lyra.css';
```

Import one style only.

## Theming

The theme is a set of CSS variables, all named `--ui-*`, so they never clash with your own. To change one, set it again in your stylesheet, after the import:

```css title="src/styles.css"
@import '@newt-js/ui/styles/nova.css';

:root {
  --ui-primary: oklch(0.55 0.2 260);
  --ui-primary-foreground: oklch(0.985 0 0);
  --ui-radius: 0.5rem;
  --ui-font-sans: 'Inter', sans-serif;
}
```

| Variable | What it is |
|---|---|
| `--ui-radius` | The base radius. Smaller and larger corners are worked out from it. |
| `--ui-font-sans`, `--ui-font-mono` | The text font and the code font. |
| `--ui-font-heading` | The font of titles. It is `--ui-font-sans` unless you set it. |
| `--ui-background`, `--ui-foreground` | The page and its text. |
| `--ui-card`, `--ui-card-foreground` | Cards, and their text. |
| `--ui-popover`, `--ui-popover-foreground` | Popovers, menus and selects, and their text. |
| `--ui-primary`, `--ui-primary-foreground` | The main action, such as a default button, and its text. |
| `--ui-secondary`, `--ui-secondary-foreground` | Secondary actions, and their text. |
| `--ui-muted`, `--ui-muted-foreground` | Quiet backgrounds, and quiet text such as descriptions. |
| `--ui-accent`, `--ui-accent-foreground` | What is hovered or selected in a list or a menu, and its text. |
| `--ui-destructive`, `--ui-destructive-foreground` | Actions that delete or cannot be undone, and errors. |
| `--ui-border` | Borders. |
| `--ui-input` | The border of form controls. |
| `--ui-ring` | The focus ring. |
| `--ui-sidebar`, `--ui-sidebar-foreground`, `--ui-sidebar-primary`, `--ui-sidebar-primary-foreground`, `--ui-sidebar-accent`, `--ui-sidebar-accent-foreground`, `--ui-sidebar-border`, `--ui-sidebar-ring` | The same roles, inside the sidebar. |

Colors are written in `oklch()`, but any CSS color works.

### Light and dark

Every color has a light value and a dark one. The light values are on `:root`. The dark ones apply under the class `dark`, usually on `<html>`. To change the dark theme, set the variables under `.dark`:

```css title="src/styles.css"
.dark {
  --ui-primary: oklch(0.75 0.15 260);
  --ui-primary-foreground: oklch(0.205 0 0);
}
```

The radius and the fonts are the same in both.

`UiDarkMode` sets the `dark` class for you. It follows the system until the person picks one, and remembers the choice:

```ts title="src/app/theme-switch.ts"
import { Component }  from '@angular/core'
import { inject }     from '@angular/core'
import { UiButton }   from '@newt-js/ui/button'
import { UiDarkMode } from '@newt-js/ui/core'

@Component({
  selector: 'app-theme-switch',
  imports: [UiButton],
  template: `<button ui-button variant="ghost" (click)="toggle()">Theme</button>`,
})
export class ThemeSwitch {
  private readonly darkMode = inject(UiDarkMode)

  toggle() {
    this.darkMode.toggleTheme()
  }
}
```

## An app that uses Tailwind

If your app has Tailwind 4 of its own, import the style's source instead of the built file. Put these three lines in your global stylesheet, in this order:

```css title="src/styles.css"
@layer ng-icon, theme, base, components, utilities;
@import 'tailwindcss';
@import '@newt-js/ui/tailwind/nova.css';
```

- The `@layer` line comes first because the first place a layer is named sets its order. It puts the icons' own color in the lowest layer, so a `text-*` class on an icon wins over it.
- Your Tailwind builds the components' classes too. There is one Tailwind and one theme: `bg-primary` in your templates is the same `--ui-primary` the components use.
- Your `dark:` variant follows the `dark` class, as the components' does.

Which way to take:

- No Tailwind in your app: the built file, `@newt-js/ui/styles/<style>.css`.
- Tailwind 4 in your app: the source, `@newt-js/ui/tailwind/<style>.css`. The built file would bring a second Tailwind, with its own reset and its own utilities.

## Use them

Each component has its own entry point, named after it. Import the component from there:

```ts
import { UiButton } from '@newt-js/ui/button'
```

What the components share, `provideUi()`, `provideUiI18n()` and `UiDarkMode`, comes from `@newt-js/ui/core`. The package's root, `@newt-js/ui`, exports nothing, so your app only takes the components it imports.

A component with several parts also exports them all in one array, such as `UiSelectImports` or `UiDialogImports`, to put in `imports` at once.

How they are named:

- Elements start with `ui-`: `<ui-select>`, `<button ui-button>`, `<input ui-input>`.
- Classes start with `Ui`: `UiButton`, `UiDialogService`.
- Inputs have no prefix: `variant`, `size`, `shape`, `disabled`, `loading`.
- A value you read back is two-way: `[(value)]`, `[(checked)]`, and `[(open)]` for what opens and closes.
- A form control's value is an input and an output, `value` and `valueChange` (`checked` and `checkedChange` for checkbox and switch). It works with `[(value)]`, `formControlName` and `ngModel`. It emits once for each change the person makes, and never when a form writes the value. It is marked as touched when it loses focus.
- Where something opens is `side` (`top`, `right`, `bottom`, `left`) and `align` (`start`, `center`, `end`), moved by `sideOffset` and `alignOffset`. How long it waits is `openDelay` and `closeDelay`.
- `closeOnOutsideClick` says whether a click outside closes it. `multiple` lets several be open or chosen, as in an accordion or a toggle group.
- What opens something else is a directive on its trigger, in camelCase, and takes what it opens: `[uiDropdown]="menu"`, `[uiContextMenu]="menu"`, `[uiPopover]="content"`, `[uiHoverCard]="content"`, `[uiTooltip]="'Saves the task'"`. Closing is `uiDialogClose`, `uiSheetClose`, and so on.
- Outputs say what happened: `selected`, `ready`, `openChange`.

### A button that opens a dialog

`UiDialogService` opens a dialog from code. `onOk` runs when the person confirms, and the dialog closes after it:

```ts title="src/app/tasks/delete-task.ts"
import { Component }       from '@angular/core'
import { inject }          from '@angular/core'
import { UiButton }        from '@newt-js/ui/button'
import { UiDialogService } from '@newt-js/ui/dialog'

@Component({
  selector: 'app-delete-task',
  imports: [UiButton],
  template: `
    <button ui-button variant="destructive" size="sm" (click)="confirm()">
      Delete
    </button>
  `,
})
export class DeleteTask {
  private readonly dialog = inject(UiDialogService)

  confirm() {
    this.dialog.create({
      title: 'Delete this task?',
      description: 'You cannot undo this.',
      okText: 'Delete',
      okDestructive: true,
      cancelText: 'Cancel',
      closeOnOutsideClick: false,
      onOk: () => this.delete(),
    })
  }

  private delete() {
    // call the API
  }
}
```

To show a component of your own inside the dialog, pass it as `content`. It can inject `UiDialogRef` to close the dialog, and `injectDialogData()` returns the `data` it was opened with.

### A menu

A trigger takes the menu it opens:

```ts title="src/app/tasks/task-actions.ts"
import { Component }         from '@angular/core'
import { UiButton }          from '@newt-js/ui/button'
import { UiDropdownImports } from '@newt-js/ui/dropdown'

@Component({
  selector: 'app-task-actions',
  imports: [UiButton, UiDropdownImports],
  template: `
    <button ui-button variant="outline" [uiDropdown]="menu">Actions</button>
    <ui-dropdown-menu-content #menu>
      <ui-dropdown-menu-item (click)="edit()">Edit</ui-dropdown-menu-item>
      <ui-dropdown-menu-item (click)="archive()">Archive</ui-dropdown-menu-item>
    </ui-dropdown-menu-content>
  `,
})
export class TaskActions {
  edit() {
    // open the form
  }

  archive() {
    // call the API
  }
}
```

### A form

`ui-input` and `ui-select` work with Angular's forms like native controls:

```ts title="src/app/tasks/new-task.ts"
import { Component }           from '@angular/core'
import { FormControl }         from '@angular/forms'
import { FormGroup }           from '@angular/forms'
import { ReactiveFormsModule } from '@angular/forms'
import { UiButton }            from '@newt-js/ui/button'
import { UiInput }             from '@newt-js/ui/input'
import { UiSelectImports }     from '@newt-js/ui/select'

@Component({
  selector: 'app-new-task',
  imports: [ReactiveFormsModule, UiButton, UiInput, UiSelectImports],
  template: `
    <form [formGroup]="form" (ngSubmit)="save()">
      <input ui-input formControlName="title" placeholder="Title" />
      <ui-select formControlName="priority" placeholder="Priority">
        <ui-select-item value="low">Low</ui-select-item>
        <ui-select-item value="high">High</ui-select-item>
      </ui-select>
      <button ui-button type="submit">Save</button>
    </form>
  `,
})
export class NewTask {
  readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true }),
    priority: new FormControl('low', { nonNullable: true }),
  })

  save() {
    // this.form.getRawValue() to the API
  }
}
```

## Every component

See [Angular components](/reference/ui/) in the reference: each component, grouped by kind, with what to import.
