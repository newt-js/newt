import { ChangeDetectionStrategy }                from '@angular/core'
import { Component }                              from '@angular/core'
import { ViewEncapsulation }                      from '@angular/core'
import { computed }                               from '@angular/core'
import { input }                                  from '@angular/core'
import { mergeClasses }                           from '@newt-js/ui/core'
import type { ClassValue }                        from 'clsx'
// --------------------------------------------------------
import { questionnaireChoiceDescriptionVariants } from './questionnaire.variants'

@Component({
  selector: 'ui-questionnaire-choice-description',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'questionnaire-choice-description',
    '[class]': 'classes()',
  },
  exportAs: 'uiQuestionnaireChoiceDescription',
})
export class UiQuestionnaireChoiceDescription {
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(questionnaireChoiceDescriptionVariants(), this.class()))
}
