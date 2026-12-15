import { InjectionToken }                 from '@angular/core'
import type { Signal }                    from '@angular/core'
// --------------------------------------------------------
import type { UiQuestionnaireItemConfig } from './questionnaire.types'

/** What the questionnaire needs from a projected item; the token keeps item and root free of an import cycle. */
export interface UiQuestionnaireItemRef {
  /** The effective settings (the item's own inputs win over `[items]`); null until its name is bound. */
  readonly settings: Signal<UiQuestionnaireItemConfig | null>
  /** The enabled choice that the shortcut at `index` selects, if any. */
  choiceAt(index: number): UiQuestionnaireChoiceRef | undefined
}

export interface UiQuestionnaireChoiceRef {
  readonly disabledState: Signal<boolean>
  select(): void
}

export const UI_QUESTIONNAIRE_ITEM = new InjectionToken<UiQuestionnaireItemRef>('UI_QUESTIONNAIRE_ITEM')
export const UI_QUESTIONNAIRE_CHOICE = new InjectionToken<UiQuestionnaireChoiceRef>('UI_QUESTIONNAIRE_CHOICE')
