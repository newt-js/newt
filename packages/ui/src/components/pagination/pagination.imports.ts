import { ZardPaginationButtonComponent }   from './pagination.component'
import { ZardPaginationComponent }         from './pagination.component'
import { ZardPaginationContentComponent }  from './pagination.component'
import { ZardPaginationEllipsisComponent } from './pagination.component'
import { ZardPaginationItemComponent }     from './pagination.component'
import { ZardPaginationNextComponent }     from './pagination.component'
import { ZardPaginationPreviousComponent } from './pagination.component'

export const ZardPaginationImports = [
  ZardPaginationContentComponent,
  ZardPaginationItemComponent,
  ZardPaginationButtonComponent,
  ZardPaginationPreviousComponent,
  ZardPaginationNextComponent,
  ZardPaginationEllipsisComponent,
  ZardPaginationComponent,
] as const;
