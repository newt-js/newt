---
title: Angular components
description: Every component of @newt-js/ui, grouped by kind, with its entry point and what to import.
sidebar:
  order: 2.7
---

Every component of `@newt-js/ui`. To install it and add its styles, read [Angular components](/guides/ui/).

Each one is imported from its own entry point, `@newt-js/ui/<name>`, such as `@newt-js/ui/button`. A component with several parts also exports `Ui<Name>Imports`, an array with all of them. What every component shares, `provideUi()`, `provideUiI18n()` and `UiDarkMode`, comes from `@newt-js/ui/core`. The root, `@newt-js/ui`, exports nothing. The names of inputs and outputs are explained in [Use them](/guides/ui/#use-them).

## Actions

- `button`: `UiButton`. A button, or a link that looks like one.
- `button-group`: `UiButtonGroupImports`. Buttons joined in one row.
- `toggle`: `UiToggle`. A button that stays on or off.
- `toggle-group`: `UiToggleGroup`. Toggles where one is on, or several with `multiple`.

## Forms

Most controls work with Angular's forms and need `@angular/forms`. The [install table](/guides/ui/#install) says which. Their value is `[(value)]`, or `[(checked)]` for checkbox and switch, and it changes through `valueChange` (or `checkedChange`).

- `field`: `UiFieldImports`. A label, a control, its description and its error, laid out together.
- `input`: `UiInput`. A text input, `<input ui-input>`.
- `textarea`: `UiTextarea`. Text on several lines, `<textarea ui-textarea>`.
- `input-group`: `UiInputGroupImports`. An input with text, icons or buttons attached.
- `input-otp`: `UiInputOtpImports`. A one-time code, one box per character.
- `checkbox`: `UiCheckbox`. A checkbox, `[(checked)]`.
- `radio-group`: `UiRadioGroupImports`. One choice among a few.
- `switch`: `UiSwitch`. On or off, applied at once, `[(checked)]`.
- `slider`: `UiSlider`. A number along a track, `[(value)]`.
- `select`: `UiSelectImports`. One or several choices from a list.
- `native-select`: `UiNativeSelect`. The browser's own select, styled.
- `combobox`: `UiComboboxImports`. A select you can type in to filter. It emits `selected`.
- `calendar`: `UiCalendar`. A month to pick a day or a range from.
- `date-picker`: `UiDatePicker`. An input that opens a calendar.
- `color-picker`: `UiColorPicker`. Picks a color. `valueChange` emits on every move of a drag, `colorCommit` once it ends.

## Overlays

- `dialog`: `UiDialogService`, or `UiDialogImports` in a template. A window over the page. In a template, `<ui-dialog [(open)]>`.
- `alert-dialog`: `UiAlertDialogService`. A dialog that asks for confirmation.
- `sheet`: `UiSheetService`. A panel that slides in from a side.
- `drawer`: `UiDrawerService`. A panel that slides in from an edge, the bottom by default. `closeOnOutsideClick` works as on dialog and sheet.
- `popover`: `UiPopoverImports`. Content shown next to its trigger on click, `[uiPopover]="content"`.
- `tooltip`: `UiTooltip`. A short text on hover or focus, `[uiTooltip]="'Text'"`.
- `hover-card`: `UiHoverCard`. A preview on hover, `[uiHoverCard]="content"`.
- `dropdown`: `UiDropdownImports`. A menu opened from a button, `[uiDropdown]="menu"`.
- `context-menu`: `UiContextMenuImports`. A menu opened with a right click, `[uiContextMenu]="menu"`.
- `command`: `UiCommandImports`. A searchable list of commands. It emits `selected`.
- `sonner`: `UiSonner` and `UiSonnerService`. Toasts. Needs `ngx-sonner`.

## Navigation

- `tabs`: `UiTabsImports`. Panels you switch between, `<ui-tab-group>` and `<ui-tab>`.
- `breadcrumb`: `UiBreadcrumbImports`. Where the page is, as a trail of links. Needs `@angular/router`.
- `pagination`: `UiPaginationImports`. Links to the pages of a list.
- `navigation-menu`: `UiNavigationMenuImports`. A site's main links, with panels, `[uiNavigationMenuTrigger]="panel"`.
- `menubar`: `UiMenubarImports`. A row of menus, as in a desktop app, `[uiMenubarTrigger]="menu"`.
- `sidebar`: `UiSidebarImports`. The side column of an app, which folds.

## Layout

- `card`: `UiCardImports`. A box with a header, a body and a footer.
- `accordion`: `UiAccordionImports`. Sections that open and close, one at a time or several with `multiple`.
- `collapsible`: `UiCollapsibleImports`. One section that opens and closes, `[uiCollapsibleTrigger]`.
- `separator`: `UiSeparator`. A line between things.
- `aspect-ratio`: `UiAspectRatio`. Keeps its content at a ratio, such as 16:9.
- `resizable`: `UiResizableImports`. Panels you resize by dragging.
- `carousel`: `UiCarouselImports`. Slides in a row. It emits `ready`. Needs the `embla-carousel` packages.
- `item`: `UiItemImports`. A row with media, a title, a description and actions.

## Data

- `table`: `UiTableImports`. A table, `<table ui-table>`.
- `data-table`: `UiDataTableImports`. A table with sorting, filters and pages. Needs `@tanstack/angular-table`.
- `avatar`: `UiAvatarImports`. A picture or initials for a person.
- `badge`: `UiBadge`. A short label.
- `kbd`: `UiKbdImports`. A key or a shortcut.

## Feedback

- `alert`: `UiAlert`. A message inside the page.
- `empty`: `UiEmpty`. What a screen shows when it has nothing.
- `progress`: `UiProgress`. A bar for how much is done.
- `spinner`: `UiSpinner`. Something is loading.
- `skeleton`: `UiSkeleton`. A placeholder while content loads.

## Chat

- `message`: `UiMessageImports`. One message of a conversation, with its avatar and header.
- `bubble`: `UiBubbleImports`. The bubble a message's text sits in.
- `message-scroller`: `UiMessageScrollerImports`. A conversation that scrolls and follows the newest message.
- `marker`: `UiMarkerImports`. A note or a divider between messages.
- `trace`: `UiTraceImports`. The steps an agent takes: reasoning, tool calls, sources.
- `attachment`: `UiAttachmentImports`. A file or an image attached to a message.
- `questionnaire`: `UiQuestionnaireImports`. Questions asked one step at a time.
