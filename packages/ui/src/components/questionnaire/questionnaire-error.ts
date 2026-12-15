import { ChangeDetectionStrategy }    from '@angular/core'
import { Component }                  from '@angular/core'
import type { OnDestroy }             from '@angular/core'
import { ViewEncapsulation }          from '@angular/core'
import { computed }                   from '@angular/core'
import { inject }                     from '@angular/core'
import { input }                      from '@angular/core'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { mergeClasses }               from '../../utils/merge-classes'
import { UiQuestionnaireItem }        from './questionnaire-item'
import { questionnaireErrorVariants } from './questionnaire.variants'

@Component({
  selector: 'ui-questionnaire-error',
  template: `
    @if (item.isInvalid()) {
      <ng-content>Choose an answer to continue.</ng-content>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'questionnaire-error',
    '[id]': 'item.errorId()',
    role: 'alert',
    '[hidden]': '!item.isInvalid()',
    '[class]': 'classes()',
  },
  exportAs: 'uiQuestionnaireError',
})
export class UiQuestionnaireError implements OnDestroy {
  readonly item = inject(UiQuestionnaireItem)
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(questionnaireErrorVariants(), this.class()))

  constructor() {
    this.item.errorPresent.set(true)
  }

  ngOnDestroy(): void {
    this.item.errorPresent.set(false)
  }
}
