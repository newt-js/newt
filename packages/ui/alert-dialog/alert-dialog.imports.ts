import { UiAlertDialog }            from './alert-dialog'
import { UiAlertDialogClose }       from './alert-dialog'
import { UiAlertDialogDescription } from './alert-dialog'
import { UiAlertDialogFooter }      from './alert-dialog'
import { UiAlertDialogHeader }      from './alert-dialog'
import { UiAlertDialogMedia }       from './alert-dialog'
import { UiAlertDialogTitle }       from './alert-dialog'

/** Every part of the declarative alert dialog, for a template that composes one. */
export const UiAlertDialogImports = [
  UiAlertDialog,
  UiAlertDialogHeader,
  UiAlertDialogMedia,
  UiAlertDialogTitle,
  UiAlertDialogDescription,
  UiAlertDialogFooter,
  UiAlertDialogClose,
] as const
