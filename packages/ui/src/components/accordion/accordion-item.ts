import { ChangeDetectionStrategy }  from '@angular/core'
import { Component }                from '@angular/core'
import { ViewEncapsulation }        from '@angular/core'
import { booleanAttribute }         from '@angular/core'
import { computed }                 from '@angular/core'
import { input }                    from '@angular/core'
import { signal }                   from '@angular/core'
import { NgIcon }                   from '@ng-icons/core'
import { provideIcons }             from '@ng-icons/core'
import { lucideChevronDown }        from '@ng-icons/lucide'
import type { ClassValue }          from 'clsx'
// --------------------------------------------------------
import { mergeClasses }             from '../../utils/merge-classes'
import type { UiAccordion }         from './accordion'
import { accordionContentVariants } from './accordion.variants'
import { accordionItemVariants }    from './accordion.variants'
import { accordionTriggerVariants } from './accordion.variants'

@Component({
  selector: 'ui-accordion-item',
  imports: [NgIcon],
  template: `
    <button
      type="button"
      [attr.aria-controls]="'content-' + value()"
      [attr.aria-expanded]="isOpen()"
      [id]="'accordion-' + value()"
      [disabled]="disabled()"
      [class]="triggerClasses()"
      (click)="toggle()"
    >
      {{ title() }}
      <ng-icon
        name="lucideChevronDown"
        class="cn-accordion-trigger-icon pointer-events-none shrink-0"
        [class]="isOpen() ? 'rotate-180' : ''"
      />
    </button>

    @if (!disabled()) {
      <div
        role="region"
        [attr.aria-labelledby]="'accordion-' + value()"
        [attr.data-state]="isOpen() ? 'open' : 'closed'"
        [id]="'content-' + value()"
        [class]="contentClasses()"
      >
        <div class="overflow-hidden">
          <div
            class="cn-accordion-content-inner [&_a]:hover:text-foreground [&_a]:underline [&_a]:underline-offset-3 [&_p:not(:last-child)]:mb-4"
          >
            <ng-content />
          </div>
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideChevronDown })],
  host: {
    // The title input is content, not the host's tooltip.
    '[attr.title]': 'null',
    'data-slot': 'accordion-item',
    '[class]': 'itemClasses()',
    '[attr.data-state]': "isOpen() ? 'open' : 'closed'",
    '[attr.data-disabled]': 'disabled()',
    '[attr.aria-disabled]': 'disabled()',
    '[attr.disabled]': 'disabled() ? "" : null',
  },
  exportAs: 'uiAccordionItem',
})
export class UiAccordionItem {
  readonly title = input<string>('')
  readonly value = input<string>('')
  readonly class = input<ClassValue>('')
  readonly disabled = input(false, { transform: booleanAttribute })

  accordion!: UiAccordion
  readonly isOpen = signal(false)

  protected readonly itemClasses = computed(() => mergeClasses(accordionItemVariants(), this.class()))
  protected readonly triggerClasses = computed(() => mergeClasses(accordionTriggerVariants()))
  protected readonly contentClasses = computed(() => mergeClasses(accordionContentVariants({ isOpen: this.isOpen() })))

  toggle(): void {
    if (this.accordion) {
      this.accordion.toggleItem(this)
    } else {
      this.isOpen.update(v => !v)
    }
  }
}
