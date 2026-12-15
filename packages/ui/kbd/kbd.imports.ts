import { UiKbd }      from './kbd'
import { UiKbdGroup } from './kbd-group'

/** Every part of the kbd component, for a template that uses more than one. */
export const UiKbdImports = [UiKbd, UiKbdGroup] as const
