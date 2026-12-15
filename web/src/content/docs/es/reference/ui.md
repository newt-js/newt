---
title: Componentes de Angular
description: Todos los componentes de @newt-js/ui, agrupados por tipo, con su punto de entrada y lo que hay que importar.
sidebar:
  order: 2.7
---

Todos los componentes de `@newt-js/ui`. Para instalarlo y añadir sus estilos, lee [Componentes de Angular](/es/guides/ui/).

Cada uno se importa de su propio punto de entrada, `@newt-js/ui/<nombre>`, como `@newt-js/ui/button`. Un componente con varias partes también exporta `Ui<Nombre>Imports`, un array con todas ellas. Lo que comparten todos, `provideUi()`, `provideUiI18n()` y `UiDarkMode`, viene de `@newt-js/ui/core`. La raíz, `@newt-js/ui`, no exporta nada. Los nombres de inputs y outputs se explican en [Úsalos](/es/guides/ui/#úsalos).

## Acciones

- `button`: `UiButton`. Un botón, o un enlace con aspecto de botón.
- `button-group`: `UiButtonGroupImports`. Botones juntos en una fila.
- `toggle`: `UiToggle`. Un botón que se queda encendido o apagado.
- `toggle-group`: `UiToggleGroup`. Varios toggles, con uno encendido, o varios con `multiple`.

## Formularios

La mayoría de los controles funcionan con los formularios de Angular y necesitan `@angular/forms`. La [tabla de instalación](/es/guides/ui/#instalar) dice cuáles. Su valor es `[(value)]`, o `[(checked)]` en checkbox y switch, y cambia con `valueChange` (o `checkedChange`).

- `field`: `UiFieldImports`. Una etiqueta, un control, su descripción y su error, colocados juntos.
- `input`: `UiInput`. Un campo de texto, `<input ui-input>`.
- `textarea`: `UiTextarea`. Texto en varias líneas, `<textarea ui-textarea>`.
- `input-group`: `UiInputGroupImports`. Un campo con texto, iconos o botones pegados.
- `input-otp`: `UiInputOtpImports`. Un código de un solo uso, una casilla por carácter.
- `checkbox`: `UiCheckbox`. Una casilla, `[(checked)]`.
- `radio-group`: `UiRadioGroupImports`. Una opción entre pocas.
- `switch`: `UiSwitch`. Encendido o apagado, al momento, `[(checked)]`.
- `slider`: `UiSlider`. Un número a lo largo de una barra, `[(value)]`.
- `select`: `UiSelectImports`. Una o varias opciones de una lista.
- `native-select`: `UiNativeSelect`. El select del navegador, con estilo.
- `combobox`: `UiComboboxImports`. Un select en el que escribes para filtrar. Emite `selected`.
- `calendar`: `UiCalendar`. Un mes en el que eliges un día o un intervalo.
- `date-picker`: `UiDatePicker`. Un campo que abre un calendario.
- `color-picker`: `UiColorPicker`. Elige un color. `valueChange` emite en cada movimiento al arrastrar, `colorCommit` una vez al soltar.

## Capas

- `dialog`: `UiDialogService`, o `UiDialogImports` en una plantilla. Una ventana sobre la página. En una plantilla, `<ui-dialog [(open)]>`.
- `alert-dialog`: `UiAlertDialogService`. Un diálogo que pide confirmación.
- `sheet`: `UiSheetService`. Un panel que entra por un lado.
- `drawer`: `UiDrawerService`. Un panel que entra por un borde, por defecto el de abajo. `closeOnOutsideClick` funciona como en dialog y sheet.
- `popover`: `UiPopoverImports`. Contenido junto al elemento que lo abre al hacer clic, `[uiPopover]="content"`.
- `tooltip`: `UiTooltip`. Un texto corto al pasar por encima o al enfocar, `[uiTooltip]="'Texto'"`.
- `hover-card`: `UiHoverCard`. Una vista previa al pasar por encima, `[uiHoverCard]="content"`.
- `dropdown`: `UiDropdownImports`. Un menú que se abre desde un botón, `[uiDropdown]="menu"`.
- `context-menu`: `UiContextMenuImports`. Un menú que se abre con el botón derecho, `[uiContextMenu]="menu"`.
- `command`: `UiCommandImports`. Una lista de comandos con buscador. Emite `selected`.
- `sonner`: `UiSonner` y `UiSonnerService`. Avisos que aparecen y se van. Necesita `ngx-sonner`.

## Navegación

- `tabs`: `UiTabsImports`. Paneles entre los que cambias, `<ui-tab-group>` y `<ui-tab>`.
- `breadcrumb`: `UiBreadcrumbImports`. Dónde está la página, como un rastro de enlaces. Necesita `@angular/router`.
- `pagination`: `UiPaginationImports`. Enlaces a las páginas de una lista.
- `navigation-menu`: `UiNavigationMenuImports`. Los enlaces principales de un sitio, con paneles, `[uiNavigationMenuTrigger]="panel"`.
- `menubar`: `UiMenubarImports`. Una fila de menús, como en una app de escritorio, `[uiMenubarTrigger]="menu"`.
- `sidebar`: `UiSidebarImports`. La columna lateral de una app, que se pliega.

## Maquetación

- `card`: `UiCardImports`. Una caja con cabecera, cuerpo y pie.
- `accordion`: `UiAccordionImports`. Secciones que se abren y se cierran, de una en una o varias con `multiple`.
- `collapsible`: `UiCollapsibleImports`. Una sección que se abre y se cierra, `[uiCollapsibleTrigger]`.
- `separator`: `UiSeparator`. Una línea entre cosas.
- `aspect-ratio`: `UiAspectRatio`. Mantiene su contenido en una proporción, como 16:9.
- `resizable`: `UiResizableImports`. Paneles que cambias de tamaño arrastrando.
- `carousel`: `UiCarouselImports`. Diapositivas en fila. Emite `ready`. Necesita los paquetes de `embla-carousel`.
- `item`: `UiItemImports`. Una fila con imagen, título, descripción y acciones.

## Datos

- `table`: `UiTableImports`. Una tabla, `<table ui-table>`.
- `data-table`: `UiDataTableImports`. Una tabla con orden, filtros y páginas. Necesita `@tanstack/angular-table`.
- `avatar`: `UiAvatarImports`. Una foto o unas iniciales para una persona.
- `badge`: `UiBadge`. Una etiqueta corta.
- `kbd`: `UiKbdImports`. Una tecla o un atajo.

## Estado

- `alert`: `UiAlert`. Un mensaje dentro de la página.
- `empty`: `UiEmpty`. Lo que muestra una pantalla cuando no tiene nada.
- `progress`: `UiProgress`. Una barra con lo que lleva hecho.
- `spinner`: `UiSpinner`. Algo se está cargando.
- `skeleton`: `UiSkeleton`. Un hueco mientras carga el contenido.

## Chat

- `message`: `UiMessageImports`. Un mensaje de una conversación, con su avatar y su cabecera.
- `bubble`: `UiBubbleImports`. La burbuja donde va el texto de un mensaje.
- `message-scroller`: `UiMessageScrollerImports`. Una conversación que se desplaza y sigue al último mensaje.
- `marker`: `UiMarkerImports`. Una nota o un separador entre mensajes.
- `trace`: `UiTraceImports`. Los pasos de un agente: razonamiento, llamadas a herramientas, fuentes.
- `attachment`: `UiAttachmentImports`. Un fichero o una imagen adjuntos a un mensaje.
- `questionnaire`: `UiQuestionnaireImports`. Preguntas de una en una, paso a paso.
