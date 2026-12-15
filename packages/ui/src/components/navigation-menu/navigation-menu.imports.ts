import { UiNavigationMenu }          from './navigation-menu'
import { UiNavigationMenuContent }   from './navigation-menu-content'
import { UiNavigationMenuIndicator } from './navigation-menu-indicator'
import { UiNavigationMenuItem }      from './navigation-menu-item'
import { UiNavigationMenuLabel }     from './navigation-menu-label'
import { UiNavigationMenuLink }      from './navigation-menu-link'
import { UiNavigationMenuList }      from './navigation-menu-list'
import { UiNavigationMenuShortcut }  from './navigation-menu-shortcut'
import { UiNavigationMenuTrigger }   from './navigation-menu-trigger'
import { UiNavigationMenuViewport }  from './navigation-menu-viewport'

export const UiNavigationMenuImports = [
  UiNavigationMenu,
  UiNavigationMenuList,
  UiNavigationMenuItem,
  UiNavigationMenuTrigger,
  UiNavigationMenuContent,
  UiNavigationMenuLink,
  UiNavigationMenuIndicator,
  UiNavigationMenuViewport,
  UiNavigationMenuLabel,
  UiNavigationMenuShortcut,
] as const
