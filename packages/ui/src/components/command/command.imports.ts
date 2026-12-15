import { UiCommand }            from './command'
import { UiCommandDivider }     from './command-divider'
import { UiCommandInput }       from './command-input'
import { UiCommandList }        from './command-list'
import { UiCommandOption }      from './command-option'
import { UiCommandOptionGroup } from './command-option-group'

export const UiCommandImports = [
  UiCommand,
  UiCommandInput,
  UiCommandList,
  UiCommandOption,
  UiCommandOptionGroup,
  UiCommandDivider,
] as const
