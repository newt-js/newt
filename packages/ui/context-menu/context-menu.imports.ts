import { UiDropdownMenuCheckboxItem } from '@newt-js/ui/dropdown'
import { UiDropdownMenuContent }      from '@newt-js/ui/dropdown'
import { UiDropdownMenuGroup }        from '@newt-js/ui/dropdown'
import { UiDropdownMenuItem }         from '@newt-js/ui/dropdown'
import { UiDropdownMenuLabel }        from '@newt-js/ui/dropdown'
import { UiDropdownMenuRadioGroup }   from '@newt-js/ui/dropdown'
import { UiDropdownMenuRadioItem }    from '@newt-js/ui/dropdown'
import { UiDropdownMenuSeparator }    from '@newt-js/ui/dropdown'
import { UiDropdownMenuShortcut }     from '@newt-js/ui/dropdown'
import { UiDropdownMenuSubContent }   from '@newt-js/ui/dropdown'
import { UiDropdownMenuSubTrigger }   from '@newt-js/ui/dropdown'
// --------------------------------------------------------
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
