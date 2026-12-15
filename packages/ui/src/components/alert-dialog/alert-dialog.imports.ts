import { ZardAlertDialogCloseDirective }       from './alert-dialog.component'
import { ZardAlertDialogComponent }            from './alert-dialog.component'
import { ZardAlertDialogDescriptionComponent } from './alert-dialog.component'
import { ZardAlertDialogFooterComponent }      from './alert-dialog.component'
import { ZardAlertDialogHeaderComponent }      from './alert-dialog.component'
import { ZardAlertDialogMediaComponent }       from './alert-dialog.component'
import { ZardAlertDialogTitleComponent }       from './alert-dialog.component'

/** Every part of the declarative alert dialog, for a template that composes one. */
export const ZardAlertDialogImports = [
  ZardAlertDialogComponent,
  ZardAlertDialogHeaderComponent,
  ZardAlertDialogMediaComponent,
  ZardAlertDialogTitleComponent,
  ZardAlertDialogDescriptionComponent,
  ZardAlertDialogFooterComponent,
  ZardAlertDialogCloseDirective,
] as const;
