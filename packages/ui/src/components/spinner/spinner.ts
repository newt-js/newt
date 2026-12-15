import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { TemplateRef }        from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { UiStringTemplateOutlet }  from '../../core/directives/string-template-outlet'
import { mergeClasses }            from '../../utils/merge-classes'

@Component({
  selector: 'ui-spinner',
  imports: [UiStringTemplateOutlet],
  template: `
    @if (icon(); as icon) {
      <ng-container *uiStringTemplateOutlet="icon; context: iconContext()" />
    } @else {
      <svg
        data-slot="spinner"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        [class]="classes()"
      >
        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
      </svg>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'inline-flex',
    role: 'status',
    '[attr.aria-label]': 'ariaLabel()',
  },
  exportAs: 'uiSpinner',
})
export class UiSpinner {
  readonly class = input<ClassValue>('')
  readonly icon = input<TemplateRef<{ $implicit: string }> | undefined>(undefined)
  /** Announced by screen readers. An input because the library ships no translations. */
  readonly ariaLabel = input('Loading')

  protected readonly classes = computed(() => mergeClasses('size-4 animate-spin', this.class()))
  protected readonly iconContext = computed(() => ({ $implicit: this.classes() }))
}
