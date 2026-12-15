import { UiButtonGroup }          from './button-group'
import { UiButtonGroupSeparator } from './button-group'
import { UiButtonGroupText }      from './button-group'

/** Every part of the button-group component, for a template that uses more than one. */
export const UiButtonGroupImports = [
  UiButtonGroup,
  UiButtonGroupSeparator,
  UiButtonGroupText,
] as const
