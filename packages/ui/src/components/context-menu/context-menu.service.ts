import type { ElementRef }       from '@angular/core'
import { Injectable }            from '@angular/core'
import type { TemplateRef }      from '@angular/core'
import type { ViewContainerRef } from '@angular/core'
import { inject }                from '@angular/core'
// --------------------------------------------------------
import { UiDropdownMenuContent } from '../dropdown/dropdown-menu-content'
import { UiDropdownService }     from '../dropdown/dropdown.service'
import type { UiMenuOrigin }     from '../dropdown/dropdown.service'

export interface UiContextMenuOptions {
  /** Where the focus returns when the menu closes; by default, whatever had it. */
  focusOrigin?: ElementRef
  /** Needed only when `menu` is a bare `TemplateRef`: a `ui-dropdown-menu-content` carries its own. */
  viewContainerRef?: ViewContainerRef
}

/**
 * Opens a menu at a pointer event or a point, for what `[ui-context-menu]` cannot do: one menu shared by many rows,
 * or an anchor that is a point on a canvas. The overlay is the dropdown's and closes on the same terms.
 */
@Injectable({ providedIn: 'root' })
export class UiContextMenuService {
  private readonly dropdownService = inject(UiDropdownService)

  /** True while a menu opened here, or any dropdown, is on screen. */
  readonly isOpen = this.dropdownService.isOpen

  create(
    origin: MouseEvent | UiMenuOrigin,
    menu: UiDropdownMenuContent | TemplateRef<void>,
    options?: UiContextMenuOptions,
  ): void {
    const template = menu instanceof UiDropdownMenuContent ? menu.contentTemplate() : menu
    const viewContainerRef =
      menu instanceof UiDropdownMenuContent ? menu.viewContainerRef : options?.viewContainerRef

    if (!viewContainerRef) {
      throw new Error(
        'UiContextMenuService.create() needs a viewContainerRef when the menu is a TemplateRef. ' +
          'Pass one in the options, or hand it a ui-dropdown-menu-content instead.',
      )
    }

    this.dropdownService.openAt(toOrigin(origin), template, viewContainerRef, options?.focusOrigin)
  }

  close(): void {
    this.dropdownService.close()
  }
}

// Not `instanceof`: `MouseEvent` is not defined on the server.
function toOrigin(origin: MouseEvent | UiMenuOrigin): UiMenuOrigin {
  return 'clientX' in origin ? { x: origin.clientX, y: origin.clientY } : origin
}
