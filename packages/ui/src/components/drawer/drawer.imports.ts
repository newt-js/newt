import { ZardDrawerCloseDirective }       from './drawer.component'
import { ZardDrawerComponent }            from './drawer.component'
import { ZardDrawerDescriptionComponent } from './drawer.component'
import { ZardDrawerFooterComponent }      from './drawer.component'
import { ZardDrawerHeaderComponent }      from './drawer.component'
import { ZardDrawerTitleComponent }       from './drawer.component'

export const ZardDrawerImports = [
  ZardDrawerComponent,
  ZardDrawerHeaderComponent,
  ZardDrawerTitleComponent,
  ZardDrawerDescriptionComponent,
  ZardDrawerFooterComponent,
  ZardDrawerCloseDirective,
] as const;
