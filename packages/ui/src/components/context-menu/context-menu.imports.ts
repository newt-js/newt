import { UiDropdownMenuItem }         from '../dropdown/dropdown-item'
import { UiDropdownMenuContent }      from '../dropdown/dropdown-menu-content'
import { UiDropdownMenuCheckboxItem } from '../dropdown/dropdown-primitives'
import { UiDropdownMenuGroup }        from '../dropdown/dropdown-primitives'
import { UiDropdownMenuLabel }        from '../dropdown/dropdown-primitives'
import { UiDropdownMenuRadioGroup }   from '../dropdown/dropdown-primitives'
import { UiDropdownMenuRadioItem }    from '../dropdown/dropdown-primitives'
import { UiDropdownMenuSeparator }    from '../dropdown/dropdown-primitives'
import { UiDropdownMenuShortcut }     from '../dropdown/dropdown-primitives'
import { UiDropdownMenuSubContent }   from '../dropdown/dropdown-submenu'
import { UiDropdownMenuSubTrigger }   from '../dropdown/dropdown-submenu'
import { UiContextMenu }              from './context-menu'

/** The trigger plus every menu primitive the content is built from. */
export const UiContextMenuImports = [
  UiContextMenu,
  UiDropdownMenuContent,
  UiDropdownMenuItem,
  UiDropdownMenuGroup,
  UiDropdownMenuLabel,
  UiDropdownMenuSeparator,
  UiDropdownMenuShortcut,
  UiDropdownMenuCheckboxItem,
  UiDropdownMenuRadioGroup,
  UiDropdownMenuRadioItem,
  UiDropdownMenuSubTrigger,
  UiDropdownMenuSubContent,
] as const
