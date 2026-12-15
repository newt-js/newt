import { UiItem }            from './item'
import { UiItemActions }     from './item'
import { UiItemContent }     from './item'
import { UiItemDescription } from './item'
import { UiItemFooter }      from './item'
import { UiItemGroup }       from './item'
import { UiItemHeader }      from './item'
import { UiItemMedia }       from './item'
import { UiItemSeparator }   from './item'
import { UiItemTitle }       from './item'
// --------------------------------------------------------
export { UiItem }            from './item'
export { UiItemActions }     from './item'
export { UiItemContent }     from './item'
export { UiItemDescription } from './item'
export { UiItemFooter }      from './item'
export { UiItemGroup }       from './item'
export { UiItemHeader }      from './item'
export { UiItemMedia }       from './item'
export { UiItemSeparator }   from './item'
export { UiItemTitle }       from './item'

export const UiItemImports = [
  UiItemGroup,
  UiItemSeparator,
  UiItem,
  UiItemMedia,
  UiItemContent,
  UiItemTitle,
  UiItemDescription,
  UiItemActions,
  UiItemHeader,
  UiItemFooter,
] as const
