import { UiMessage }        from './message'
import { UiMessageAvatar }  from './message'
import { UiMessageContent } from './message'
import { UiMessageFooter }  from './message'
import { UiMessageGroup }   from './message'
import { UiMessageHeader }  from './message'
// --------------------------------------------------------
export { UiMessage }        from './message'
export { UiMessageAvatar }  from './message'
export { UiMessageContent } from './message'
export { UiMessageFooter }  from './message'
export { UiMessageGroup }   from './message'
export { UiMessageHeader }  from './message'

export const UiMessageImports = [
  UiMessageGroup,
  UiMessage,
  UiMessageAvatar,
  UiMessageContent,
  UiMessageHeader,
  UiMessageFooter,
] as const
