import { ChangeDetectionStrategy }       from '@angular/core'
import { Component }                     from '@angular/core'
import type { Signal }                   from '@angular/core'
import { ViewEncapsulation }             from '@angular/core'
import { computed }                      from '@angular/core'
import { inject }                        from '@angular/core'
import { input }                         from '@angular/core'
import { NgIcon }                        from '@ng-icons/core'
import { provideIcons }                  from '@ng-icons/core'
import { lucideLoaderCircle }            from '@ng-icons/lucide'
// --------------------------------------------------------
import { mergeClasses }                  from '../../utils/merge-classes'
import { UiButton }                      from '../button/button'
import type { UiButtonVariant }          from '../button/button.variants'
import { buttonVariants }                from '../button/button.variants'
import { UiQuestionnaire }               from './questionnaire'
import { questionnaireNextVariants }     from './questionnaire.variants'
import { questionnairePreviousVariants } from './questionnaire.variants'
import { questionnaireSkipVariants }     from './questionnaire.variants'
import { questionnaireSubmitVariants }   from './questionnaire.variants'

const NAVIGATION_BUTTON_TEMPLATE = `
  @if (loading()) {
    <ng-icon name="lucideLoaderCircle" class="animate-spin duration-2000" />
  }
  <ng-content />
`

/**
 * Shared behavior of the four navigation buttons: the questionnaire decides when the action is available,
 * the button only adds its own disabled and loading state on top.
 */
@Component({
  imports: [NgIcon],
  template: NAVIGATION_BUTTON_TEMPLATE,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideLoaderCircle })],
  host: {
    '[hidden]': '!available()',
    '[attr.disabled]': 'disabledState() ? "" : null',
    '[attr.aria-disabled]': 'disabledState() ? "true" : null',
    '[attr.aria-busy]': 'loading() ? "true" : null',
    '(click)': 'handleClick()',
  },
})
export abstract class UiQuestionnaireNavigationButton extends UiButton {
  protected readonly questionnaire = inject(UiQuestionnaire)

  // Always native buttons with their own disabled state: off, the host bindings inherited from UiButton (disabled,
  // aria-disabled, role, tabindex) stay inert and cannot overwrite the ones above.
  protected override readonly isNotInsideOfButtonOrLink = computed(() => false)

  /** Whether the questionnaire currently offers this action. */
  protected abstract readonly available: Signal<boolean>
  protected abstract readonly slotVariants: () => string

  readonly disabledState = computed(
    () => this.disabled() || this.loading() || this.questionnaire.disabled() || !this.available(),
  )

  protected override readonly classes = computed(() =>
    mergeClasses(
      buttonVariants({
        variant: this.variant(),
        size: this.size(),
        shape: this.shape(),
        loading: this.loading(),
        disabled: this.disabledState(),
      }),
      this.slotVariants(),
      this.class(),
    ),
  )

  /** The questionnaire call this button triggers; the submit button leaves it to the native form submit. */
  protected abstract act(): void

  protected handleClick(): void {
    if (!this.disabledState()) {
      this.act()
    }
  }
}

@Component({
  selector: 'button[ui-questionnaire-previous]',
  imports: [NgIcon],
  template: NAVIGATION_BUTTON_TEMPLATE,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideLoaderCircle })],
  host: {
    type: 'button',
    'data-slot': 'questionnaire-previous',
  },
  exportAs: 'uiQuestionnairePrevious',
})
export class UiQuestionnairePrevious extends UiQuestionnaireNavigationButton {
  override readonly variant = input<UiButtonVariant>('outline')
  protected readonly available = this.questionnaire.canMoveBack
  protected readonly slotVariants = questionnairePreviousVariants

  protected act(): void {
    this.questionnaire.previous()
  }
}

@Component({
  selector: 'button[ui-questionnaire-skip]',
  imports: [NgIcon],
  template: NAVIGATION_BUTTON_TEMPLATE,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideLoaderCircle })],
  host: {
    type: 'button',
    'data-slot': 'questionnaire-skip',
  },
  exportAs: 'uiQuestionnaireSkip',
})
export class UiQuestionnaireSkip extends UiQuestionnaireNavigationButton {
  override readonly variant = input<UiButtonVariant>('outline')
  protected readonly available = this.questionnaire.canSkip
  protected readonly slotVariants = questionnaireSkipVariants

  protected act(): void {
    this.questionnaire.skip()
  }
}

@Component({
  selector: 'button[ui-questionnaire-next]',
  imports: [NgIcon],
  template: NAVIGATION_BUTTON_TEMPLATE,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideLoaderCircle })],
  host: {
    type: 'button',
    'data-slot': 'questionnaire-next',
  },
  exportAs: 'uiQuestionnaireNext',
})
export class UiQuestionnaireNext extends UiQuestionnaireNavigationButton {
  protected readonly available = this.questionnaire.canMoveNext
  protected readonly slotVariants = questionnaireNextVariants

  protected act(): void {
    this.questionnaire.next()
  }
}

@Component({
  selector: 'button[ui-questionnaire-submit]',
  imports: [NgIcon],
  template: NAVIGATION_BUTTON_TEMPLATE,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideLoaderCircle })],
  host: {
    type: 'submit',
    'data-slot': 'questionnaire-submit',
  },
  exportAs: 'uiQuestionnaireSubmit',
})
export class UiQuestionnaireSubmit extends UiQuestionnaireNavigationButton {
  protected readonly available = this.questionnaire.canSubmit
  protected readonly slotVariants = questionnaireSubmitVariants

  protected act(): void {
    // The native submit event on the form does the work.
  }
}
