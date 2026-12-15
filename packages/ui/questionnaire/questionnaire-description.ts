import { ChangeDetectionStrategy }          from '@angular/core'
import { Component }                        from '@angular/core'
import type { OnDestroy }                   from '@angular/core'
import { ViewEncapsulation }                from '@angular/core'
import { computed }                         from '@angular/core'
import { inject }                           from '@angular/core'
import { input }                            from '@angular/core'
import { mergeClasses }                     from '@newt-js/ui/core'
import type { ClassValue }                  from 'clsx'
// --------------------------------------------------------
import { UiQuestionnaireItem }              from './questionnaire-item'
import { questionnaireDescriptionVariants } from './questionnaire.variants'

@Component({
  selector: 'ui-questionnaire-description',
  template: `
    <p>
      <ng-content />
    </p>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'questionnaire-description',
    '[id]': 'item.descriptionId()',
    '[class]': 'classes()',
  },
  exportAs: 'uiQuestionnaireDescription',
})
export class UiQuestionnaireDescription implements OnDestroy {
  readonly item = inject(UiQuestionnaireItem)
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(questionnaireDescriptionVariants(), this.class()))

  constructor() {
    this.item.descriptionPresent.set(true)
  }

  ngOnDestroy(): void {
    this.item.descriptionPresent.set(false)
  }
}
