import { ZardCardActionComponent }      from './card.component'
import { ZardCardComponent }            from './card.component'
import { ZardCardContentComponent }     from './card.component'
import { ZardCardDescriptionComponent } from './card.component'
import { ZardCardFooterComponent }      from './card.component'
import { ZardCardHeaderComponent }      from './card.component'
import { ZardCardTitleComponent }       from './card.component'

export const ZardCardImports = [
  ZardCardComponent,
  ZardCardHeaderComponent,
  ZardCardTitleComponent,
  ZardCardDescriptionComponent,
  ZardCardActionComponent,
  ZardCardContentComponent,
  ZardCardFooterComponent,
] as const;
