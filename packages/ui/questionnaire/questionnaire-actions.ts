import { ChangeDetectionStrategy }      from '@angular/core'
import { Component }                    from '@angular/core'
import { ViewEncapsulation }            from '@angular/core'
import { computed }                     from '@angular/core'
import { input }                        from '@angular/core'
import { mergeClasses }                 from '@newt-js/ui/core'
import type { ClassValue }              from 'clsx'
// --------------------------------------------------------
import { questionnaireActionsVariants } from './questionnaire.variants'

@Component({
  selector: 'ui-questionnaire-actions',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'questionnaire-actions',
    '[class]': 'classes()',
  },
  exportAs: 'uiQuestionnaireActions',
})
export class UiQuestionnaireActions {
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(questionnaireActionsVariants(), this.class()))
}
