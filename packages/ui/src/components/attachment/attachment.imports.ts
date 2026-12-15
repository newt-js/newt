import { ZardAttachmentActionComponent }      from '@/components/attachment/attachment.component'
import { ZardAttachmentActionsComponent }     from '@/components/attachment/attachment.component'
import { ZardAttachmentComponent }            from '@/components/attachment/attachment.component'
import { ZardAttachmentContentComponent }     from '@/components/attachment/attachment.component'
import { ZardAttachmentDescriptionComponent } from '@/components/attachment/attachment.component'
import { ZardAttachmentGroupComponent }       from '@/components/attachment/attachment.component'
import { ZardAttachmentMediaComponent }       from '@/components/attachment/attachment.component'
import { ZardAttachmentTitleComponent }       from '@/components/attachment/attachment.component'
import { ZardAttachmentTriggerDirective }     from '@/components/attachment/attachment.component'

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
