---
title: Componentes de React
description: Instala @newt-js/ui, añade sus estilos en una línea y cambia el tema.
sidebar:
  order: 6
---

`@newt-js/ui` es una librería de componentes de React para una app que sirve newt (mira [Servir una app](/es/guides/app/)). Sus componentes son los de [shadcn](https://ui.shadcn.com), en su estilo radix-nova, tal como los escribe la línea de comandos de shadcn, con licencia MIT, y los mantiene newt. Instalas el paquete e importas sus componentes. Nunca los copias en tu app.

Necesita React 19.

## Instalar

```sh
bun add @newt-js/ui radix-ui lucide-react class-variance-authority cn
```

Una app de React ya tiene `react` y `react-dom`. Esos seis son lo que importan los componentes, y el paquete se los deja a tu app, así que tiene una sola copia de cada uno.

## Estilos en una línea

Importa los estilos en tu hoja de estilos global:

```css title="src/styles.css"
@import '@newt-js/ui/styles.css';
```

Ya está. El fichero viene construido, con Tailwind dentro, así que tu app no necesita Tailwind.

El fichero trae el reset de Tailwind, su preflight: quita los márgenes del navegador y el aspecto por defecto de títulos, listas y botones. También da a `<body>` el fondo y el color de texto del tema, y a cada elemento el color de borde del tema.

Todo está dentro de capas de CSS (`@layer`). El CSS que no está en ninguna capa siempre gana al que está en una, así que tus estilos ganan a los de los componentes sin `!important`.

Hay un solo estilo, el nova de shadcn. Los colores y las esquinas cambian con el tema, no con otro fichero.

## El tema

El tema son las variables de CSS de shadcn. Para cambiar una, dale otro valor en tu hoja de estilos, después del import:

```css title="src/styles.css"
@import '@newt-js/ui/styles.css';

:root {
  --primary: oklch(0.55 0.2 260);
  --primary-foreground: oklch(0.985 0 0);
  --radius: 0.5rem;
}
```

| Variable | Qué es |
|---|---|
| `--radius` | El radio base. Las esquinas más pequeñas y más grandes salen de él. |
| `--background`, `--foreground` | La página y su texto. |
| `--card`, `--card-foreground` | Las tarjetas y su texto. |
| `--popover`, `--popover-foreground` | Popovers, menús y selects, y su texto. |
| `--primary`, `--primary-foreground` | La acción principal, como un botón normal, y su texto. |
| `--secondary`, `--secondary-foreground` | Las acciones secundarias y su texto. |
| `--muted`, `--muted-foreground` | Fondos discretos, y texto discreto como las descripciones. |
| `--accent`, `--accent-foreground` | Lo que está bajo el ratón o elegido en una lista o un menú, y su texto. |
| `--destructive` | Las acciones que borran o no se pueden deshacer, y los errores. |
| `--border` | Los bordes. |
| `--input` | El borde de los controles de formulario. |
| `--ring` | El anillo del foco. |
| `--chart-1` a `--chart-5` | Los colores de las gráficas. |
| `--sidebar`, `--sidebar-foreground`, `--sidebar-primary`, `--sidebar-primary-foreground`, `--sidebar-accent`, `--sidebar-accent-foreground`, `--sidebar-border`, `--sidebar-ring` | Los mismos papeles, dentro de una barra lateral. |

Los colores vienen en `oklch()`, pero vale cualquier color de CSS. La fuente es Geist cuando la página la tiene (`@fontsource-variable/geist`), o la del sistema.

### Claro y oscuro

Cada color tiene un valor claro y uno oscuro. Los claros están en `:root`. Los oscuros se aplican bajo la clase `dark`, normalmente en `<html>`. Para cambiar el tema oscuro, da valor a las variables bajo `.dark`:

```css title="src/styles.css"
.dark {
  --primary: oklch(0.75 0.15 260);
  --primary-foreground: oklch(0.205 0 0);
}
```

El radio es el mismo en los dos. Tu app pone ella misma la clase `dark` en `<html>`, cuando la persona elige el tema oscuro o el sistema lo prefiere.

## Una app que usa Tailwind

Si tu app tiene su propio Tailwind 4, importa el código de los componentes en lugar del fichero construido. Pon estas dos líneas en tu hoja de estilos global, en este orden:

```css title="src/styles.css"
@import 'tailwindcss';
@import '@newt-js/ui/tailwind.css';
```

- Tu Tailwind construye también las clases de los componentes. Hay un solo Tailwind y un solo tema: `bg-primary` en tus componentes es el mismo `--primary` que usan los de newt.
- Tu variante `dark:` sigue a la clase `dark`, igual que la de los componentes.

Qué forma elegir:

- Tu app no tiene Tailwind: el fichero construido, `@newt-js/ui/styles.css`.
- Tu app tiene Tailwind 4: el código, `@newt-js/ui/tailwind.css`. El fichero construido traería un segundo Tailwind, con su propio reset y sus propias utilidades.

## Úsalos

Cada componente tiene su propio punto de entrada, con el nombre que le da shadcn. Importa el componente de ahí:

```tsx
import { Button } from '@newt-js/ui/button'
```

La raíz del paquete, `@newt-js/ui`, no exporta nada, así que tu app solo se lleva los componentes que importa.

Cada punto de entrada exporta lo que exporta el fichero de shadcn, con los nombres de shadcn: `@newt-js/ui/dialog` da `Dialog`, `DialogTrigger`, `DialogContent` y el resto de sus partes, `@newt-js/ui/button` da `Button` y `buttonVariants`. Sus props son las de shadcn, así que la documentación de shadcn es la suya:

- `variant` y `size` eligen un aspecto: `<Button variant="outline" size="sm">`.
- `asChild` le da el aspecto a su hijo en vez de a un elemento propio: `<Button asChild><a href="/tasks">Tareas</a></Button>`.
- Lo que se abre y se cierra es de Radix: `open` y `onOpenChange` para controlarlo, o ninguno de los dos y lleva el suyo.
- `className` añade clases a cualquier parte.

### Un botón que abre un diálogo

Un diálogo es el elemento que lo abre y su contenido. `DialogClose` lo cierra:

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
        <Button variant="destructive" size="sm">Borrar</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¿Borrar esta tarea?</DialogTitle>
          <DialogDescription>No se puede deshacer.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancelar</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="destructive" onClick={onDelete}>Borrar</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
```

### Un menú

El botón que lo abre y el menú:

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
        <Button variant="outline">Acciones</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={onEdit}>Editar</DropdownMenuItem>
        <DropdownMenuItem onSelect={onArchive}>Archivar</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
```

### Un formulario

`Field` coloca juntos una etiqueta, un control, su descripción y su error. `fieldErrors` de [`@newt-js/client`](/es/reference/client/#fielderrors) da por campo los errores de un `ApiError`:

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
        <FieldLabel htmlFor="title">Título</FieldLabel>
        <Input id="title" name="title" aria-invalid={!!errors.title} />
        <FieldError>{errors.title}</FieldError>
      </Field>
      <Button type="submit">Guardar</Button>
    </form>
  )
}
```

## Todos los componentes

Mira [Componentes de React](/es/reference/ui/) en la referencia: cada componente, agrupado por tipo, con lo que hay que importar.
