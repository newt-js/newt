import { ZardSheetCloseDirective }       from '@/components/sheet/sheet.component'
import { ZardSheetComponent }            from '@/components/sheet/sheet.component'
import { ZardSheetDescriptionComponent } from '@/components/sheet/sheet.component'
import { ZardSheetFooterComponent }      from '@/components/sheet/sheet.component'
import { ZardSheetHeaderComponent }      from '@/components/sheet/sheet.component'
import { ZardSheetTitleComponent }       from '@/components/sheet/sheet.component'

/** Every part of the declarative sheet, for a template that composes one. */
export const ZardSheetImports = [
  ZardSheetComponent,
  ZardSheetHeaderComponent,
  ZardSheetTitleComponent,
  ZardSheetDescriptionComponent,
  ZardSheetFooterComponent,
  ZardSheetCloseDirective,
] as const;
