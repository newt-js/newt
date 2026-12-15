import { ZardDropdownMenuItemComponent }         from '@/components/dropdown/dropdown-item.component'
import { ZardDropdownMenuContentComponent }      from '@/components/dropdown/dropdown-menu-content.component'
import { ZardDropdownMenuCheckboxItemComponent } from '@/components/dropdown/dropdown-primitives.component'
import { ZardDropdownMenuGroupComponent }        from '@/components/dropdown/dropdown-primitives.component'
import { ZardDropdownMenuLabelComponent }        from '@/components/dropdown/dropdown-primitives.component'
import { ZardDropdownMenuRadioGroupComponent }   from '@/components/dropdown/dropdown-primitives.component'
import { ZardDropdownMenuRadioItemComponent }    from '@/components/dropdown/dropdown-primitives.component'
import { ZardDropdownMenuSeparatorComponent }    from '@/components/dropdown/dropdown-primitives.component'
import { ZardDropdownMenuShortcutComponent }     from '@/components/dropdown/dropdown-primitives.component'
import { ZardDropdownMenuSubContentComponent }   from '@/components/dropdown/dropdown-submenu.component'
import { ZardDropdownMenuSubTriggerComponent }   from '@/components/dropdown/dropdown-submenu.component'
import { ZardDropdownDirective }                 from '@/components/dropdown/dropdown-trigger.directive'
import { ZardDropdownMenuComponent }             from '@/components/dropdown/dropdown.component'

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
