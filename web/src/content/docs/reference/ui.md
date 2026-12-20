---
title: React components
description: Every component of @newt-js/ui, grouped by kind, with its entry point and what to import.
sidebar:
  order: 2.7
---

Every component of `@newt-js/ui`. To install it and add its styles, read [React components](/guides/ui/).

Each one is imported from its own entry point, `@newt-js/ui/<name>`, named as shadcn names it, such as `@newt-js/ui/button` or `@newt-js/ui/dropdown-menu`. Each exports what shadcn's file exports, its parts included, under shadcn's names, and takes shadcn's props. The root, `@newt-js/ui`, exports nothing. How to use them is in [Use them](/guides/ui/#use-them).

## Actions

- `button`: `Button`, `buttonVariants`. A button, or, with `asChild`, a link that looks like one. `variant` is `default`, `outline`, `secondary`, `ghost`, `destructive` or `link`; `size` is `default`, `xs`, `sm`, `lg`, or `icon` and its sizes.

## Forms

- `field`: `Field`, `FieldLabel`, `FieldDescription`, `FieldError`, `FieldGroup`, `FieldSet`, `FieldLegend`, `FieldContent`, `FieldTitle`, `FieldSeparator`. A label, a control, its description and its error, laid out together. `FieldError` shows its children, or the `message` of each of its `errors`.
- `label`: `Label`. A control's label.
- `input`: `Input`. A text input.
- `textarea`: `Textarea`. Text on several lines.
- `checkbox`: `Checkbox`. A checkbox, `checked` and `onCheckedChange`.
- `radio-group`: `RadioGroup`, `RadioGroupItem`. One choice among a few.
- `select`: `Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, `SelectGroup`, `SelectLabel`, `SelectSeparator` and its scroll buttons. One choice from a list, `value` and `onValueChange`.

## Overlays

- `dialog`: `Dialog`, `DialogTrigger`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`, `DialogClose`, `DialogOverlay`, `DialogPortal`. A window over the page, `open` and `onOpenChange`.
- `dropdown-menu`: `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`, and its groups, labels, separators, shortcuts, checkbox and radio items and submenus. A menu opened from a button.
- `tooltip`: `Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipProvider`. A short text on hover or focus, under a `TooltipProvider`.

## Navigation

- `breadcrumb`: `Breadcrumb`, `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbPage`, `BreadcrumbSeparator`, `BreadcrumbEllipsis`. Where the page is, as a trail of links.

## Layout

- `card`: `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`. A box with a header, a body and a footer.
- `separator`: `Separator`. A line between things.
- `item`: `Item`, `ItemMedia`, `ItemContent`, `ItemTitle`, `ItemDescription`, `ItemActions`, `ItemHeader`, `ItemFooter`, `ItemGroup`, `ItemSeparator`. A row with media, a title, a description and actions.

## Data

- `table`: `Table`, `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead`, `TableCell`, `TableCaption`. A table.
- `badge`: `Badge`, `badgeVariants`. A short label.

## Feedback

- `alert`: `Alert`, `AlertTitle`, `AlertDescription`, `AlertAction`. A message inside the page.
- `empty`: `Empty`, `EmptyHeader`, `EmptyMedia`, `EmptyTitle`, `EmptyDescription`, `EmptyContent`. What a screen shows when it has nothing.
- `spinner`: `Spinner`. Something is loading.
- `skeleton`: `Skeleton`. A placeholder while content loads.
