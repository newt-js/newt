import { ZardDialogCloseDirective }       from './dialog.component'
import { ZardDialogComponent }            from './dialog.component'
import { ZardDialogDescriptionComponent } from './dialog.component'
import { ZardDialogFooterComponent }      from './dialog.component'
import { ZardDialogHeaderComponent }      from './dialog.component'
import { ZardDialogTitleComponent }       from './dialog.component'

/** Every part of the declarative dialog, for a template that composes one. */
export const ZardDialogImports = [
  ZardDialogComponent,
  ZardDialogHeaderComponent,
  ZardDialogTitleComponent,
  ZardDialogDescriptionComponent,
  ZardDialogFooterComponent,
  ZardDialogCloseDirective,
] as const;
