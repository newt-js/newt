import { UiQuestionnaire }                  from './questionnaire'
import { UiQuestionnaireActions }           from './questionnaire-actions'
import { UiQuestionnaireChoice }            from './questionnaire-choice'
import { UiQuestionnaireChoiceDescription } from './questionnaire-choice-description'
import { UiQuestionnaireChoices }           from './questionnaire-choices'
import { UiQuestionnaireDescription }       from './questionnaire-description'
import { UiQuestionnaireError }             from './questionnaire-error'
import { UiQuestionnaireInput }             from './questionnaire-input'
import { UiQuestionnaireItem }              from './questionnaire-item'
import { UiQuestionnaireNext }              from './questionnaire-navigation'
import { UiQuestionnairePrevious }          from './questionnaire-navigation'
import { UiQuestionnaireSkip }              from './questionnaire-navigation'
import { UiQuestionnaireSubmit }            from './questionnaire-navigation'
import { UiQuestionnaireProgress }          from './questionnaire-progress'
import { UiQuestionnaireTitle }             from './questionnaire-title'

export const UiQuestionnaireImports = [
  UiQuestionnaire,
  UiQuestionnaireChoice,
  UiQuestionnaireChoiceDescription,
  UiQuestionnaireChoices,
  UiQuestionnaireItem,
  UiQuestionnaireProgress,
  UiQuestionnaireActions,
  UiQuestionnaireTitle,
  UiQuestionnaireDescription,
  UiQuestionnaireInput,
  UiQuestionnaireError,
  UiQuestionnairePrevious,
  UiQuestionnaireSkip,
  UiQuestionnaireNext,
  UiQuestionnaireSubmit,
] as const

export {
  UiQuestionnaire,
  UiQuestionnaireChoice,
  UiQuestionnaireChoiceDescription,
  UiQuestionnaireChoices,
  UiQuestionnaireItem,
  UiQuestionnaireProgress,
  UiQuestionnaireActions,
  UiQuestionnaireTitle,
  UiQuestionnaireDescription,
  UiQuestionnaireInput,
  UiQuestionnaireError,
  UiQuestionnairePrevious,
  UiQuestionnaireSkip,
  UiQuestionnaireNext,
  UiQuestionnaireSubmit,
}
