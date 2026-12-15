import { ZardDialogCloseDirective }       from '@/components/dialog/dialog.component'
import { ZardDialogComponent }            from '@/components/dialog/dialog.component'
import { ZardDialogDescriptionComponent } from '@/components/dialog/dialog.component'
import { ZardDialogFooterComponent }      from '@/components/dialog/dialog.component'
import { ZardDialogHeaderComponent }      from '@/components/dialog/dialog.component'
import { ZardDialogTitleComponent }       from '@/components/dialog/dialog.component'

/** Every part of the declarative dialog, for a template that composes one. */
export const ZardDialogImports = [
  ZardDialogComponent,
  ZardDialogHeaderComponent,
  ZardDialogTitleComponent,
  ZardDialogDescriptionComponent,
  ZardDialogFooterComponent,
  ZardDialogCloseDirective,
] as const;
