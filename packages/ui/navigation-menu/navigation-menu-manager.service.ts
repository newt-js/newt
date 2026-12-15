import { Injectable }                   from '@angular/core'
// --------------------------------------------------------
import type { UiNavigationMenuTrigger } from './navigation-menu-trigger'

// For hover triggers in overlay mode: opening one closes the previous. Triggers that share a viewport go through
// `UiNavigationMenuService`, one per root.
@Injectable({
  providedIn: 'root',
})
export class UiNavigationMenuManagerService {
  private activeHoverMenu: UiNavigationMenuTrigger | null = null

  registerHoverMenu(menu: UiNavigationMenuTrigger): void {
    if (this.activeHoverMenu && this.activeHoverMenu !== menu) {
      this.activeHoverMenu.close()
    }
    this.activeHoverMenu = menu
  }

  unregisterHoverMenu(menu: UiNavigationMenuTrigger): void {
    if (this.activeHoverMenu === menu) {
      this.activeHoverMenu = null
    }
  }

  closeActiveMenu(): void {
    if (this.activeHoverMenu) {
      this.activeHoverMenu.close()
      this.activeHoverMenu = null
    }
  }
}
