import { ZardDropdownMenuItemComponent }         from './dropdown-item.component'
import { ZardDropdownMenuContentComponent }      from './dropdown-menu-content.component'
import { ZardDropdownMenuCheckboxItemComponent } from './dropdown-primitives.component'
import { ZardDropdownMenuGroupComponent }        from './dropdown-primitives.component'
import { ZardDropdownMenuLabelComponent }        from './dropdown-primitives.component'
import { ZardDropdownMenuRadioGroupComponent }   from './dropdown-primitives.component'
import { ZardDropdownMenuRadioItemComponent }    from './dropdown-primitives.component'
import { ZardDropdownMenuSeparatorComponent }    from './dropdown-primitives.component'
import { ZardDropdownMenuShortcutComponent }     from './dropdown-primitives.component'
import { ZardDropdownMenuSubContentComponent }   from './dropdown-submenu.component'
import { ZardDropdownMenuSubTriggerComponent }   from './dropdown-submenu.component'
import { ZardDropdownDirective }                 from './dropdown-trigger.directive'
import { ZardDropdownMenuComponent }             from './dropdown.component'

export const ZardDropdownImports = [
  ZardDropdownMenuComponent,
  ZardDropdownMenuItemComponent,
  ZardDropdownMenuContentComponent,
  ZardDropdownMenuGroupComponent,
  ZardDropdownMenuSeparatorComponent,
  ZardDropdownMenuShortcutComponent,
  ZardDropdownMenuCheckboxItemComponent,
  ZardDropdownMenuRadioGroupComponent,
  ZardDropdownMenuRadioItemComponent,
  ZardDropdownMenuLabelComponent,
  ZardDropdownMenuSubTriggerComponent,
  ZardDropdownMenuSubContentComponent,
  ZardDropdownDirective,
] as const;
