import { ChangeDetectionStrategy }    from '@angular/core'
import { Component }                  from '@angular/core'
import { ViewEncapsulation }          from '@angular/core'
import { computed }                   from '@angular/core'
import { input }                      from '@angular/core'
import { mergeClasses }               from '@newt-js/ui/core'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { questionnaireTitleVariants } from './questionnaire.variants'

@Component({
  selector: 'ui-questionnaire-title',
  template: `
    <legend>
      <ng-content />
    </legend>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'questionnaire-title',
    '[class]': 'classes()',
  },
  exportAs: 'uiQuestionnaireTitle',
})
export class UiQuestionnaireTitle {
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(questionnaireTitleVariants(), this.class()))
}
