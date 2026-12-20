---
title: Componentes de React
description: Todos los componentes de @newt-js/ui, agrupados por tipo, con su punto de entrada y lo que hay que importar.
sidebar:
  order: 2.7
---

Todos los componentes de `@newt-js/ui`. Para instalarlo y añadir sus estilos, lee [Componentes de React](/es/guides/ui/).

Cada uno se importa de su propio punto de entrada, `@newt-js/ui/<nombre>`, con el nombre que le da shadcn, como `@newt-js/ui/button` o `@newt-js/ui/dropdown-menu`. Cada uno exporta lo que exporta el fichero de shadcn, sus partes incluidas, con los nombres de shadcn, y recibe las props de shadcn. La raíz, `@newt-js/ui`, no exporta nada. Cómo usarlos está en [Úsalos](/es/guides/ui/#úsalos).

## Acciones

- `button`: `Button`, `buttonVariants`. Un botón o, con `asChild`, un enlace con aspecto de botón. `variant` es `default`, `outline`, `secondary`, `ghost`, `destructive` o `link`; `size` es `default`, `xs`, `sm`, `lg`, o `icon` y sus tamaños.

## Formularios

- `field`: `Field`, `FieldLabel`, `FieldDescription`, `FieldError`, `FieldGroup`, `FieldSet`, `FieldLegend`, `FieldContent`, `FieldTitle`, `FieldSeparator`. Una etiqueta, un control, su descripción y su error, colocados juntos. `FieldError` muestra sus hijos, o el `message` de cada uno de sus `errors`.
- `label`: `Label`. La etiqueta de un control.
- `input`: `Input`. Un campo de texto.
- `textarea`: `Textarea`. Texto en varias líneas.
- `checkbox`: `Checkbox`. Una casilla, `checked` y `onCheckedChange`.
- `radio-group`: `RadioGroup`, `RadioGroupItem`. Una opción entre unas pocas.
- `select`: `Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, `SelectGroup`, `SelectLabel`, `SelectSeparator` y sus botones de desplazamiento. Una opción de una lista, `value` y `onValueChange`.

## Capas

- `dialog`: `Dialog`, `DialogTrigger`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`, `DialogClose`, `DialogOverlay`, `DialogPortal`. Una ventana sobre la página, `open` y `onOpenChange`.
- `dropdown-menu`: `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`, y sus grupos, etiquetas, separadores, atajos, opciones de casilla y de radio y submenús. Un menú que se abre desde un botón.
- `tooltip`: `Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipProvider`. Un texto corto al pasar el ratón o al enfocar, bajo un `TooltipProvider`.

## Navegación

- `breadcrumb`: `Breadcrumb`, `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbPage`, `BreadcrumbSeparator`, `BreadcrumbEllipsis`. Dónde está la página, como un rastro de enlaces.

## Maquetación

- `card`: `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`. Una caja con cabecera, cuerpo y pie.
- `separator`: `Separator`. Una línea entre cosas.
- `item`: `Item`, `ItemMedia`, `ItemContent`, `ItemTitle`, `ItemDescription`, `ItemActions`, `ItemHeader`, `ItemFooter`, `ItemGroup`, `ItemSeparator`. Una fila con imagen, título, descripción y acciones.

## Datos

- `table`: `Table`, `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead`, `TableCell`, `TableCaption`. Una tabla.
- `badge`: `Badge`, `badgeVariants`. Una etiqueta corta.

## Estado

- `alert`: `Alert`, `AlertTitle`, `AlertDescription`, `AlertAction`. Un mensaje dentro de la página.
- `empty`: `Empty`, `EmptyHeader`, `EmptyMedia`, `EmptyTitle`, `EmptyDescription`, `EmptyContent`. Lo que muestra una pantalla cuando no tiene nada.
- `spinner`: `Spinner`. Algo está cargando.
- `skeleton`: `Skeleton`. Un hueco mientras carga el contenido.
