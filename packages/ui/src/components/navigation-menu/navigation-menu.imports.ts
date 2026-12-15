import { ZardNavigationMenuContentDirective }   from '@/components/navigation-menu/navigation-menu-content.directive'
import { ZardNavigationMenuIndicatorComponent } from '@/components/navigation-menu/navigation-menu-indicator.component'
import { ZardNavigationMenuItemDirective }      from '@/components/navigation-menu/navigation-menu-item.directive'
import { ZardNavigationMenuLabelComponent }     from '@/components/navigation-menu/navigation-menu-label.component'
import { ZardNavigationMenuLinkDirective }      from '@/components/navigation-menu/navigation-menu-link.directive'
import { ZardNavigationMenuListDirective }      from '@/components/navigation-menu/navigation-menu-list.directive'
import { ZardNavigationMenuShortcutComponent }  from '@/components/navigation-menu/navigation-menu-shortcut.component'
import { ZardNavigationMenuTriggerDirective }   from '@/components/navigation-menu/navigation-menu-trigger.directive'
import { ZardNavigationMenuViewportComponent }  from '@/components/navigation-menu/navigation-menu-viewport.component'
import { ZardNavigationMenuComponent }          from '@/components/navigation-menu/navigation-menu.component'

export const ZardNavigationMenuImports = [
  ZardNavigationMenuComponent,
  ZardNavigationMenuListDirective,
  ZardNavigationMenuItemDirective,
  ZardNavigationMenuTriggerDirective,
  ZardNavigationMenuContentDirective,
  ZardNavigationMenuLinkDirective,
  ZardNavigationMenuIndicatorComponent,
  ZardNavigationMenuViewportComponent,
  ZardNavigationMenuLabelComponent,
  ZardNavigationMenuShortcutComponent,
] as const;
