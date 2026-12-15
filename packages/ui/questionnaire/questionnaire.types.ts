export type UiQuestionnaireAnswer = string | string[]
export type UiQuestionnaireAnswers = Record<string, UiQuestionnaireAnswer>
export type UiQuestionnaireShortcutMode = 'none' | 'letters' | 'numbers'

export interface UiQuestionnaireChoiceConfig {
  value: string
  label?: string
  disabled?: boolean
}

export interface UiQuestionnaireItemConfig {
  name: string
  choices?: readonly UiQuestionnaireChoiceConfig[]
  required?: boolean
  multiple?: boolean
  disabled?: boolean
}
