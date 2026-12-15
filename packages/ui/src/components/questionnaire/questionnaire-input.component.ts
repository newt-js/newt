import { ChangeDetectionStrategy }           from '@angular/core'
import { Component }                         from '@angular/core'
import { ViewEncapsulation }                 from '@angular/core'
import { booleanAttribute }                  from '@angular/core'
import { computed }                          from '@angular/core'
import { inject }                            from '@angular/core'
import { input }                             from '@angular/core'
import type { ClassValue }                   from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                      from '../../utils/merge-classes'
import { ZardQuestionnaireItemComponent }    from './questionnaire-item.component'
import { questionnaireInputVariants }        from './questionnaire.variants'
import { questionnaireInputWrapperVariants } from './questionnaire.variants'

@Component({
  selector: 'z-questionnaire-input',
  template: `
    <input
      data-slot="questionnaire-input"
      [type]="type()"
      [name]="item.zName()"
      [attr.value]="value()"
      [placeholder]="placeholder()"
      [disabled]="disabledState()"
      [attr.aria-label]="ariaLabel()"
      [attr.aria-invalid]="item.isInvalid() ? 'true' : null"
      [attr.aria-describedby]="item.ariaDescribedBy()"
      [class]="inputClasses()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'questionnaire-input-wrapper',
    '[class]': 'wrapperClasses',
  },
  exportAs: 'zQuestionnaireInput',
})
export class ZardQuestionnaireInputComponent {
  readonly item = inject(ZardQuestionnaireItemComponent);

  readonly type = input('text');
  readonly value = input('');
  readonly placeholder = input('');
  readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
  readonly zDisabled = input(false, { transform: booleanAttribute });
  readonly class = input<ClassValue>('');

  protected readonly disabledState = computed(() => this.zDisabled() || this.item.isDisabled());
  protected readonly inputClasses = computed(() => mergeClasses(questionnaireInputVariants(), this.class()));
  protected readonly wrapperClasses = questionnaireInputWrapperVariants();
}
