import { ChangeDetectionStrategy }           from '@angular/core'
import { Component }                         from '@angular/core'
import { HostAttributeToken }                from '@angular/core'
import { ViewEncapsulation }                 from '@angular/core'
import { booleanAttribute }                  from '@angular/core'
import { computed }                          from '@angular/core'
import { inject }                            from '@angular/core'
import { input }                             from '@angular/core'
import { mergeClasses }                      from '@newt-js/ui/core'
import type { ClassValue }                   from 'clsx'
// --------------------------------------------------------
import { UiQuestionnaireItem }               from './questionnaire-item'
import { questionnaireInputVariants }        from './questionnaire.variants'
import { questionnaireInputWrapperVariants } from './questionnaire.variants'

@Component({
  selector: 'ui-questionnaire-input',
  template: `
    <input
      data-slot="questionnaire-input"
      [type]="type()"
      [name]="item.name()"
      [attr.value]="value()"
      [placeholder]="placeholder()"
      [disabled]="isDisabled()"
      [attr.aria-label]="label()"
      [attr.aria-invalid]="item.isInvalid() ? 'true' : null"
      [attr.aria-describedby]="item.ariaDescribedBy()"
      [class]="inputClasses()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'questionnaire-input-wrapper',
    // The label names the inner input, not the wrapper.
    '[attr.aria-label]': 'null',
    '[class]': 'wrapperClasses',
  },
  exportAs: 'uiQuestionnaireInput',
})
export class UiQuestionnaireInput {
  readonly item = inject(UiQuestionnaireItem)

  readonly type = input('text')
  readonly value = input('')
  readonly placeholder = input('')
  readonly ariaLabel = input<string | null>(null)
  // A static `aria-label` on the host, as on a native input.
  private readonly hostAriaLabel = inject(new HostAttributeToken('aria-label'), { optional: true })
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  protected readonly label = computed(() => this.ariaLabel() ?? this.hostAriaLabel)
  protected readonly isDisabled = computed(() => this.disabled() || this.item.isDisabled())
  protected readonly inputClasses = computed(() => mergeClasses(questionnaireInputVariants(), this.class()))
  protected readonly wrapperClasses = questionnaireInputWrapperVariants()
}
