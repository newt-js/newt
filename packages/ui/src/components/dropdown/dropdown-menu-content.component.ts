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
import type { ZardDropdownAlign }  from './dropdown-positions'
import type { ZardDropdownSide }   from './dropdown-positions'
import { dropdownContentVariants } from './dropdown.variants'

@Component({
  selector: 'z-dropdown-menu-content',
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
  exportAs: 'zDropdownMenuContent',
})
export class ZardDropdownMenuContentComponent {
  /**
   * Where the template is instantiated from when a service — rather than a trigger directive —
   * opens this menu, so `ZardContextMenuService.create()` needs nothing but the menu itself.
   */
  readonly viewContainerRef = inject(ViewContainerRef);

  readonly contentTemplate = viewChild.required<TemplateRef<unknown>>('contentTemplate');

  readonly class = input<ClassValue>('');

  /** Edge of the trigger the menu opens from. Same meaning as Radix's `side`. */
  readonly zSide = input<ZardDropdownSide>('bottom');
  /** Alignment along that edge. Same meaning as Radix's `align`. */
  readonly zAlign = input<ZardDropdownAlign>('start');
  /** Gap between trigger and menu, in pixels. Same meaning as Radix's `sideOffset`. */
  readonly zSideOffset = input(4, { transform: numberAttribute });

  protected readonly contentClasses = computed(() => mergeClasses(dropdownContentVariants(), this.class()));
}
