import { ZardDropdownMenuItemComponent }         from '../dropdown/dropdown-item.component'
import { ZardDropdownMenuContentComponent }      from '../dropdown/dropdown-menu-content.component'
import { ZardDropdownMenuCheckboxItemComponent } from '../dropdown/dropdown-primitives.component'
import { ZardDropdownMenuGroupComponent }        from '../dropdown/dropdown-primitives.component'
import { ZardDropdownMenuLabelComponent }        from '../dropdown/dropdown-primitives.component'
import { ZardDropdownMenuRadioGroupComponent }   from '../dropdown/dropdown-primitives.component'
import { ZardDropdownMenuRadioItemComponent }    from '../dropdown/dropdown-primitives.component'
import { ZardDropdownMenuSeparatorComponent }    from '../dropdown/dropdown-primitives.component'
import { ZardDropdownMenuShortcutComponent }     from '../dropdown/dropdown-primitives.component'
import { ZardDropdownMenuSubContentComponent }   from '../dropdown/dropdown-submenu.component'
import { ZardDropdownMenuSubTriggerComponent }   from '../dropdown/dropdown-submenu.component'
import { ZardContextMenuDirective }              from './context-menu.directive'

/** The trigger plus every menu primitive the content is built from. */
export const ZardContextMenuImports = [
  ZardContextMenuDirective,
  ZardDropdownMenuContentComponent,
  ZardDropdownMenuItemComponent,
  ZardDropdownMenuGroupComponent,
  ZardDropdownMenuLabelComponent,
  ZardDropdownMenuSeparatorComponent,
  ZardDropdownMenuShortcutComponent,
  ZardDropdownMenuCheckboxItemComponent,
  ZardDropdownMenuRadioGroupComponent,
  ZardDropdownMenuRadioItemComponent,
  ZardDropdownMenuSubTriggerComponent,
  ZardDropdownMenuSubContentComponent,
] as const;
