import { UiDialog }            from './dialog'
import { UiDialogClose }       from './dialog'
import { UiDialogDescription } from './dialog'
import { UiDialogFooter }      from './dialog'
import { UiDialogHeader }      from './dialog'
import { UiDialogTitle }       from './dialog'

/** Every part of the declarative dialog, for a template that composes one. */
export const UiDialogImports = [
  UiDialog,
  UiDialogHeader,
  UiDialogTitle,
  UiDialogDescription,
  UiDialogFooter,
  UiDialogClose,
] as const
