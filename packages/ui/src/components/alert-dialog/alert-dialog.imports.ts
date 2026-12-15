import { ZardAlertDialogCloseDirective }       from '@/components/alert-dialog/alert-dialog.component'
import { ZardAlertDialogComponent }            from '@/components/alert-dialog/alert-dialog.component'
import { ZardAlertDialogDescriptionComponent } from '@/components/alert-dialog/alert-dialog.component'
import { ZardAlertDialogFooterComponent }      from '@/components/alert-dialog/alert-dialog.component'
import { ZardAlertDialogHeaderComponent }      from '@/components/alert-dialog/alert-dialog.component'
import { ZardAlertDialogMediaComponent }       from '@/components/alert-dialog/alert-dialog.component'
import { ZardAlertDialogTitleComponent }       from '@/components/alert-dialog/alert-dialog.component'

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
