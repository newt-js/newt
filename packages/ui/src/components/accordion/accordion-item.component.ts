import type { ZardAccordionComponent } from '@/components/accordion/accordion.component'
import { accordionContentVariants }    from '@/components/accordion/accordion.variants'
import { accordionItemVariants }       from '@/components/accordion/accordion.variants'
import { accordionTriggerVariants }    from '@/components/accordion/accordion.variants'
import { mergeClasses }                from '@/utils/merge-classes'
import { ChangeDetectionStrategy }     from '@angular/core'
import { Component }                   from '@angular/core'
import { ViewEncapsulation }           from '@angular/core'
import { booleanAttribute }            from '@angular/core'
import { computed }                    from '@angular/core'
import { input }                       from '@angular/core'
import { signal }                      from '@angular/core'
import { NgIcon }                      from '@ng-icons/core'
import { provideIcons }                from '@ng-icons/core'
import { lucideChevronDown }           from '@ng-icons/lucide'
import type { ClassValue }             from 'clsx'

@Component({
  selector: 'z-accordion-item',
  imports: [NgIcon],
  template: `
    <button
      type="button"
      [attr.aria-controls]="'content-' + zValue()"
      [attr.aria-expanded]="isOpen()"
      [id]="'accordion-' + zValue()"
      [disabled]="zDisabled()"
      [class]="triggerClasses()"
      (click)="toggle()"
    >
      {{ zTitle() }}
      <ng-icon
        name="lucideChevronDown"
        class="cn-accordion-trigger-icon pointer-events-none shrink-0"
        [class]="isOpen() ? 'rotate-180' : ''"
      />
    </button>

    @if (!zDisabled()) {
      <div
        role="region"
        [attr.aria-labelledby]="'accordion-' + zValue()"
        [attr.data-state]="isOpen() ? 'open' : 'closed'"
        [id]="'content-' + zValue()"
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
    'data-slot': 'accordion-item',
    '[class]': 'itemClasses()',
    '[attr.data-state]': "isOpen() ? 'open' : 'closed'",
    '[attr.data-disabled]': 'zDisabled()',
    '[attr.aria-disabled]': 'zDisabled()',
    '[attr.disabled]': 'zDisabled()',
  },
  exportAs: 'zAccordionItem',
})
export class ZardAccordionItemComponent {
  readonly zTitle = input<string>('');
  readonly zValue = input<string>('');
  readonly class = input<ClassValue>('');
  readonly zDisabled = input(false, { transform: booleanAttribute });

  accordion!: ZardAccordionComponent;
  readonly isOpen = signal(false);

  protected readonly itemClasses = computed(() => mergeClasses(accordionItemVariants(), this.class()));
  protected readonly triggerClasses = computed(() => mergeClasses(accordionTriggerVariants()));
  protected readonly contentClasses = computed(() => mergeClasses(accordionContentVariants({ isOpen: this.isOpen() })));

  toggle(): void {
    if (this.accordion) {
      this.accordion.toggleItem(this);
    } else {
      this.isOpen.update(v => !v);
    }
  }
}
