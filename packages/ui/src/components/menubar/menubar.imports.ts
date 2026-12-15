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
import { ZardMenubarTriggerDirective }           from './menubar-trigger.directive'
import { ZardMenubarComponent }                  from './menubar.component'

/** The bar, its trigger, and every menu primitive the menus are built from. */
export const ZardMenubarImports = [
  ZardMenubarComponent,
  ZardMenubarTriggerDirective,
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
