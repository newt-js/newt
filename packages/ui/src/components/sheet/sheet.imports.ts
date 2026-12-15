import { ZardSheetCloseDirective }       from './sheet.component'
import { ZardSheetComponent }            from './sheet.component'
import { ZardSheetDescriptionComponent } from './sheet.component'
import { ZardSheetFooterComponent }      from './sheet.component'
import { ZardSheetHeaderComponent }      from './sheet.component'
import { ZardSheetTitleComponent }       from './sheet.component'

/** Every part of the declarative sheet, for a template that composes one. */
export const ZardSheetImports = [
  ZardSheetComponent,
  ZardSheetHeaderComponent,
  ZardSheetTitleComponent,
  ZardSheetDescriptionComponent,
  ZardSheetFooterComponent,
  ZardSheetCloseDirective,
] as const;
