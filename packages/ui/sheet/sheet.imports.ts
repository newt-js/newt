import { UiSheet }            from './sheet'
import { UiSheetClose }       from './sheet'
import { UiSheetDescription } from './sheet'
import { UiSheetFooter }      from './sheet'
import { UiSheetHeader }      from './sheet'
import { UiSheetTitle }       from './sheet'

/** Every part of the declarative sheet, for a template that composes one. */
export const UiSheetImports = [
  UiSheet,
  UiSheetHeader,
  UiSheetTitle,
  UiSheetDescription,
  UiSheetFooter,
  UiSheetClose,
] as const
