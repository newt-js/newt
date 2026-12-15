import { ZardCardActionComponent }      from '@/components/card/card.component'
import { ZardCardComponent }            from '@/components/card/card.component'
import { ZardCardContentComponent }     from '@/components/card/card.component'
import { ZardCardDescriptionComponent } from '@/components/card/card.component'
import { ZardCardFooterComponent }      from '@/components/card/card.component'
import { ZardCardHeaderComponent }      from '@/components/card/card.component'
import { ZardCardTitleComponent }       from '@/components/card/card.component'

export const ZardCardImports = [
  ZardCardComponent,
  ZardCardHeaderComponent,
  ZardCardTitleComponent,
  ZardCardDescriptionComponent,
  ZardCardActionComponent,
  ZardCardContentComponent,
  ZardCardFooterComponent,
] as const;
