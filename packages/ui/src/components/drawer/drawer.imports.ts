import { ZardDrawerCloseDirective }       from '@/components/drawer/drawer.component'
import { ZardDrawerComponent }            from '@/components/drawer/drawer.component'
import { ZardDrawerDescriptionComponent } from '@/components/drawer/drawer.component'
import { ZardDrawerFooterComponent }      from '@/components/drawer/drawer.component'
import { ZardDrawerHeaderComponent }      from '@/components/drawer/drawer.component'
import { ZardDrawerTitleComponent }       from '@/components/drawer/drawer.component'

export const ZardDrawerImports = [
  ZardDrawerComponent,
  ZardDrawerHeaderComponent,
  ZardDrawerTitleComponent,
  ZardDrawerDescriptionComponent,
  ZardDrawerFooterComponent,
  ZardDrawerCloseDirective,
] as const;
