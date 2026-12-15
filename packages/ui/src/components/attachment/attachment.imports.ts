import { ZardAttachmentActionComponent }      from './attachment.component'
import { ZardAttachmentActionsComponent }     from './attachment.component'
import { ZardAttachmentComponent }            from './attachment.component'
import { ZardAttachmentContentComponent }     from './attachment.component'
import { ZardAttachmentDescriptionComponent } from './attachment.component'
import { ZardAttachmentGroupComponent }       from './attachment.component'
import { ZardAttachmentMediaComponent }       from './attachment.component'
import { ZardAttachmentTitleComponent }       from './attachment.component'
import { ZardAttachmentTriggerDirective }     from './attachment.component'

export const ZardAttachmentImports = [
  ZardAttachmentComponent,
  ZardAttachmentMediaComponent,
  ZardAttachmentContentComponent,
  ZardAttachmentTitleComponent,
  ZardAttachmentDescriptionComponent,
  ZardAttachmentActionsComponent,
  ZardAttachmentActionComponent,
  ZardAttachmentTriggerDirective,
  ZardAttachmentGroupComponent,
] as const;
