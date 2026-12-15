---
title: Componentes de Angular
description: Instala @newt-js/ui, añade sus estilos en una línea, elige un estilo y cambia el tema.
sidebar:
  order: 6
---

`@newt-js/ui` es una librería de componentes de Angular para una app que sirve newt (mira [Servir una app](/es/guides/app/)). Sus componentes vienen de [zardui](https://www.zardui.com), con licencia MIT, y los mantiene newt. Instalas el paquete e importas sus componentes. Nunca los copias en tu app.

Necesita Angular 22.

## Instalar

```sh
bun add @newt-js/ui @angular/cdk @ng-icons/core @ng-icons/lucide class-variance-authority clsx tailwind-merge
```

Una app de Angular ya tiene `@angular/core`, `@angular/common`, `@angular/platform-browser` y `rxjs`.

Algunos componentes necesitan un paquete más. Instálalo solo si los usas:

| Paquete | Lo necesita |
|---|---|
| `@angular/forms` | Los controles de formulario: `input`, `textarea`, `select`, `checkbox`, `switch`, `radio-group`, `slider`, `toggle`, `toggle-group`, `combobox`, `command`, `calendar`, `date-picker`, `color-picker`, `input-otp`, `questionnaire` |
| `@angular/router` | `breadcrumb` |
| `@tanstack/angular-table` | `data-table` |
| `embla-carousel`, `embla-carousel-angular`, `embla-carousel-autoplay`, `embla-carousel-class-names`, `embla-carousel-wheel-gestures` | `carousel` |
| `ngx-sonner` | `sonner` |

Después dale a la app sus providers:

```ts title="src/app/app.config.ts"
import type { ApplicationConfig } from '@angular/core'
import { provideUi }              from '@newt-js/ui/core'
import { provideUiI18n }          from '@newt-js/ui/core'

export const appConfig: ApplicationConfig = {
  providers: [provideUi(), provideUiI18n('es-ES')],
}
```

- `provideUi()` añade los modificadores de eventos que usan los componentes en sus plantillas, como `(click.stop)` y `(input.debounce.300)`. Tus plantillas también pueden usarlos.
- `provideUiI18n()` fija el idioma de los textos que escriben los propios componentes, como los del calendario. Acepta `'en-US'`, `'es-ES'`, `'fr-FR'`, `'de-DE'`, `'it-IT'`, `'pt-BR'` o `'pt-PT'`.

## Estilos en una línea

Importa un estilo en tu hoja de estilos global:

```css title="src/styles.css"
@import '@newt-js/ui/styles/nova.css';
```

O ponlo en `angular.json`:

```json title="angular.json"
"styles": ["@newt-js/ui/styles/nova.css", "src/styles.css"]
```

Ya está. El fichero viene construido, así que tu app no necesita Tailwind.

El fichero trae el reset de Tailwind, su preflight: quita los márgenes del navegador y el aspecto por defecto de títulos, listas y botones. También da a `<body>` el fondo y el color de texto del tema, y a cada elemento el color de borde del tema.

Todo está dentro de capas de CSS (`@layer`). El CSS que no está en ninguna capa siempre gana al que está en una, así que tus estilos ganan a los de los componentes sin `!important`. Hay una regla fuera: `ng-icon[class*='size-']`, para que una clase `size-*` en un icono le dé su tamaño.

## Elige un estilo

Hay ocho estilos. Cambian los espacios, las esquinas, la densidad y la tipografía. Nunca cambian los inputs de un componente.

`nova` es el de por defecto. Los demás son `vega`, `maia`, `lyra`, `mira`, `luma`, `sera` y `rhea`. Para cambiar, cambia el nombre del fichero:

```css title="src/styles.css"
@import '@newt-js/ui/styles/lyra.css';
```

Importa solo uno.

## El tema

El tema es un conjunto de variables de CSS, todas con nombre `--ui-*`, así que nunca chocan con las tuyas. Para cambiar una, dale otro valor en tu hoja de estilos, después del import:

```css title="src/styles.css"
@import '@newt-js/ui/styles/nova.css';

:root {
  --ui-primary: oklch(0.55 0.2 260);
  --ui-primary-foreground: oklch(0.985 0 0);
  --ui-radius: 0.5rem;
  --ui-font-sans: 'Inter', sans-serif;
}
```

| Variable | Qué es |
|---|---|
| `--ui-radius` | El radio base. Las esquinas más pequeñas y más grandes salen de él. |
| `--ui-font-sans`, `--ui-font-mono` | La fuente del texto y la del código. |
| `--ui-font-heading` | La fuente de los títulos. Es `--ui-font-sans` si no le das otra. |
| `--ui-background`, `--ui-foreground` | La página y su texto. |
| `--ui-card`, `--ui-card-foreground` | Las tarjetas y su texto. |
| `--ui-popover`, `--ui-popover-foreground` | Popovers, menús y selects, y su texto. |
| `--ui-primary`, `--ui-primary-foreground` | La acción principal, como un botón normal, y su texto. |
| `--ui-secondary`, `--ui-secondary-foreground` | Las acciones secundarias y su texto. |
| `--ui-muted`, `--ui-muted-foreground` | Fondos discretos, y texto discreto como las descripciones. |
| `--ui-accent`, `--ui-accent-foreground` | Lo que está bajo el ratón o elegido en una lista o un menú, y su texto. |
| `--ui-destructive`, `--ui-destructive-foreground` | Las acciones que borran o no se pueden deshacer, y los errores. |
| `--ui-border` | Los bordes. |
| `--ui-input` | El borde de los controles de formulario. |
| `--ui-ring` | El anillo del foco. |
| `--ui-sidebar`, `--ui-sidebar-foreground`, `--ui-sidebar-primary`, `--ui-sidebar-primary-foreground`, `--ui-sidebar-accent`, `--ui-sidebar-accent-foreground`, `--ui-sidebar-border`, `--ui-sidebar-ring` | Los mismos papeles, dentro de la barra lateral. |

Los colores vienen en `oklch()`, pero vale cualquier color de CSS.

### Claro y oscuro

Cada color tiene un valor claro y uno oscuro. Los claros están en `:root`. Los oscuros se aplican bajo la clase `dark`, normalmente en `<html>`. Para cambiar el tema oscuro, da valor a las variables bajo `.dark`:

```css title="src/styles.css"
.dark {
  --ui-primary: oklch(0.75 0.15 260);
  --ui-primary-foreground: oklch(0.205 0 0);
}
```

El radio y las fuentes son los mismos en los dos.

`UiDarkMode` pone la clase `dark` por ti. Sigue al sistema hasta que la persona elige uno, y recuerda lo que eligió:

```ts title="src/app/theme-switch.ts"
import { Component }  from '@angular/core'
import { inject }     from '@angular/core'
import { UiButton }   from '@newt-js/ui/button'
import { UiDarkMode } from '@newt-js/ui/core'

@Component({
  selector: 'app-theme-switch',
  imports: [UiButton],
  template: `<button ui-button variant="ghost" (click)="toggle()">Tema</button>`,
})
export class ThemeSwitch {
  private readonly darkMode = inject(UiDarkMode)

  toggle() {
    this.darkMode.toggleTheme()
  }
}
```

## Una app que usa Tailwind

Si tu app tiene su propio Tailwind 4, importa el código del estilo en lugar del fichero construido. Pon estas tres líneas en tu hoja de estilos global, en este orden:

```css title="src/styles.css"
@layer ng-icon, theme, base, components, utilities;
@import 'tailwindcss';
@import '@newt-js/ui/tailwind/nova.css';
```

- La línea `@layer` va primero porque el primer sitio donde se nombra una capa fija su orden. Pone el color propio de los iconos en la capa más baja, así que una clase `text-*` en un icono le gana.
- Tu Tailwind construye también las clases de los componentes. Hay un solo Tailwind y un solo tema: `bg-primary` en tus plantillas es el mismo `--ui-primary` que usan los componentes.
- Tu variante `dark:` sigue a la clase `dark`, igual que la de los componentes.

Qué forma elegir:

- Tu app no tiene Tailwind: el fichero construido, `@newt-js/ui/styles/<estilo>.css`.
- Tu app tiene Tailwind 4: el código, `@newt-js/ui/tailwind/<estilo>.css`. El fichero construido traería un segundo Tailwind, con su propio reset y sus propias utilidades.

## Úsalos

Cada componente tiene su propio punto de entrada, con su nombre. Importa el componente de ahí:

```ts
import { UiButton } from '@newt-js/ui/button'
```

Lo que comparten los componentes, `provideUi()`, `provideUiI18n()` y `UiDarkMode`, viene de `@newt-js/ui/core`. La raíz del paquete, `@newt-js/ui`, no exporta nada, así que tu app solo se lleva los componentes que importa.

Un componente con varias partes también las exporta todas en un array, como `UiSelectImports` o `UiDialogImports`, para ponerlas en `imports` de una vez.

Cómo se llaman:

- Los elementos empiezan por `ui-`: `<ui-select>`, `<button ui-button>`, `<input ui-input>`.
- Las clases empiezan por `Ui`: `UiButton`, `UiDialogService`.
- Los inputs no llevan prefijo: `variant`, `size`, `shape`, `disabled`, `loading`.
- Un valor que vuelves a leer va en los dos sentidos: `[(value)]`, `[(checked)]`, y `[(open)]` para lo que se abre y se cierra.
- El valor de un control de formulario es un input y un output, `value` y `valueChange` (`checked` y `checkedChange` en checkbox y switch). Funciona con `[(value)]`, `formControlName` y `ngModel`. Emite una vez por cada cambio que hace la persona, y nunca cuando un formulario escribe el valor. Se marca como tocado cuando pierde el foco.
- Dónde se abre algo es `side` (`top`, `right`, `bottom`, `left`) y `align` (`start`, `center`, `end`), y se desplaza con `sideOffset` y `alignOffset`. Lo que espera es `openDelay` y `closeDelay`.
- `closeOnOutsideClick` dice si un clic fuera lo cierra. `multiple` deja abrir o elegir varios, como en un accordion o un toggle group.
- Lo que abre otra cosa es una directiva en el elemento que la abre, en camelCase, y recibe lo que abre: `[uiDropdown]="menu"`, `[uiContextMenu]="menu"`, `[uiPopover]="content"`, `[uiHoverCard]="content"`, `[uiTooltip]="'Guarda la tarea'"`. Para cerrar, `uiDialogClose`, `uiSheetClose` y las demás.
- Los outputs dicen lo que pasó: `selected`, `ready`, `openChange`.

### Un botón que abre un diálogo

`UiDialogService` abre un diálogo desde el código. `onOk` se ejecuta cuando la persona confirma, y después el diálogo se cierra:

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
      Borrar
    </button>
  `,
})
export class DeleteTask {
  private readonly dialog = inject(UiDialogService)

  confirm() {
    this.dialog.create({
      title: '¿Borrar esta tarea?',
      description: 'No se puede deshacer.',
      okText: 'Borrar',
      okDestructive: true,
      cancelText: 'Cancelar',
      closeOnOutsideClick: false,
      onOk: () => this.delete(),
    })
  }

  private delete() {
    // llama a la API
  }
}
```

Para mostrar un componente tuyo dentro del diálogo, pásalo en `content`. Puede inyectar `UiDialogRef` para cerrarlo, e `injectDialogData()` le devuelve el `data` con el que se abrió.

### Un menú

El botón que lo abre recibe el menú:

```ts title="src/app/tasks/task-actions.ts"
import { Component }         from '@angular/core'
import { UiButton }          from '@newt-js/ui/button'
import { UiDropdownImports } from '@newt-js/ui/dropdown'

@Component({
  selector: 'app-task-actions',
  imports: [UiButton, UiDropdownImports],
  template: `
    <button ui-button variant="outline" [uiDropdown]="menu">Acciones</button>
    <ui-dropdown-menu-content #menu>
      <ui-dropdown-menu-item (click)="edit()">Editar</ui-dropdown-menu-item>
      <ui-dropdown-menu-item (click)="archive()">Archivar</ui-dropdown-menu-item>
    </ui-dropdown-menu-content>
  `,
})
export class TaskActions {
  edit() {
    // abre el formulario
  }

  archive() {
    // llama a la API
  }
}
```

### Un formulario

`ui-input` y `ui-select` funcionan con los formularios de Angular como los controles nativos:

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
      <input ui-input formControlName="title" placeholder="Título" />
      <ui-select formControlName="priority" placeholder="Prioridad">
        <ui-select-item value="low">Baja</ui-select-item>
        <ui-select-item value="high">Alta</ui-select-item>
      </ui-select>
      <button ui-button type="submit">Guardar</button>
    </form>
  `,
})
export class NewTask {
  readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true }),
    priority: new FormControl('low', { nonNullable: true }),
  })

  save() {
    // this.form.getRawValue() a la API
  }
}
```

## Todos los componentes

Mira [Componentes de Angular](/es/reference/ui/) en la referencia: cada componente, agrupado por tipo, con lo que hay que importar.
