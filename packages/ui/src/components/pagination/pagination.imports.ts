import { ZardPaginationButtonComponent }   from '@/components/pagination/pagination.component'
import { ZardPaginationComponent }         from '@/components/pagination/pagination.component'
import { ZardPaginationContentComponent }  from '@/components/pagination/pagination.component'
import { ZardPaginationEllipsisComponent } from '@/components/pagination/pagination.component'
import { ZardPaginationItemComponent }     from '@/components/pagination/pagination.component'
import { ZardPaginationNextComponent }     from '@/components/pagination/pagination.component'
import { ZardPaginationPreviousComponent } from '@/components/pagination/pagination.component'

export const ZardPaginationImports = [
  ZardPaginationContentComponent,
  ZardPaginationItemComponent,
  ZardPaginationButtonComponent,
  ZardPaginationPreviousComponent,
  ZardPaginationNextComponent,
  ZardPaginationEllipsisComponent,
  ZardPaginationComponent,
] as const;
