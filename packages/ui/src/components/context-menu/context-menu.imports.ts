import { ZardContextMenuDirective }              from '@/components/context-menu/context-menu.directive'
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
