import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { TemplateRef }        from '@angular/core'
import { ViewContainerRef }        from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import { numberAttribute }         from '@angular/core'
import { viewChild }               from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import type { UiDropdownAlign }    from './dropdown-positions'
import type { UiDropdownSide }     from './dropdown-positions'
import { dropdownContentVariants } from './dropdown.variants'

@Component({
  selector: 'ui-dropdown-menu-content',
  template: `
    <ng-template #contentTemplate>
      <div
        [class]="contentClasses()"
        role="menu"
        data-slot="dropdown-menu-content"
        data-state="open"
        tabindex="-1"
        aria-orientation="vertical"
      >
        <ng-content />
      </div>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[style.display]': '"none"',
  },
  exportAs: 'uiDropdownMenuContent',
})
export class UiDropdownMenuContent {
  // Where a service, rather than a trigger, instantiates the template, so `UiContextMenuService.create()` needs only
  // the menu.
  readonly viewContainerRef = inject(ViewContainerRef)

  readonly contentTemplate = viewChild.required<TemplateRef<unknown>>('contentTemplate')

  readonly class = input<ClassValue>('')

  readonly side = input<UiDropdownSide>('bottom')
  readonly align = input<UiDropdownAlign>('start')
  /** Gap between trigger and menu, in pixels. */
  readonly sideOffset = input(4, { transform: numberAttribute })

  protected readonly contentClasses = computed(() => mergeClasses(dropdownContentVariants(), this.class()))
}
