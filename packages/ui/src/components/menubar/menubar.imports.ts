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
import { UiMenubar }                  from './menubar'
import { UiMenubarTrigger }           from './menubar-trigger'

/** The bar, its trigger, and every menu primitive the menus are built from. */
export const UiMenubarImports = [
  UiMenubar,
  UiMenubarTrigger,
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
