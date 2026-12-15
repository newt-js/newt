import { UiAttachment }            from './attachment'
import { UiAttachmentAction }      from './attachment'
import { UiAttachmentActions }     from './attachment'
import { UiAttachmentContent }     from './attachment'
import { UiAttachmentDescription } from './attachment'
import { UiAttachmentGroup }       from './attachment'
import { UiAttachmentMedia }       from './attachment'
import { UiAttachmentTitle }       from './attachment'
import { UiAttachmentTrigger }     from './attachment'

export const UiAttachmentImports = [
  UiAttachment,
  UiAttachmentMedia,
  UiAttachmentContent,
  UiAttachmentTitle,
  UiAttachmentDescription,
  UiAttachmentActions,
  UiAttachmentAction,
  UiAttachmentTrigger,
  UiAttachmentGroup,
] as const
