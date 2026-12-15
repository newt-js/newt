import { ZardTableBodyComponent }    from '@/components/table/table.component'
import { ZardTableCaptionComponent } from '@/components/table/table.component'
import { ZardTableCellComponent }    from '@/components/table/table.component'
import { ZardTableComponent }        from '@/components/table/table.component'
import { ZardTableFooterComponent }  from '@/components/table/table.component'
import { ZardTableHeadComponent }    from '@/components/table/table.component'
import { ZardTableHeaderComponent }  from '@/components/table/table.component'
import { ZardTableRowComponent }     from '@/components/table/table.component'

export const ZardTableImports = [
  ZardTableComponent,
  ZardTableHeaderComponent,
  ZardTableBodyComponent,
  ZardTableRowComponent,
  ZardTableHeadComponent,
  ZardTableCellComponent,
  ZardTableCaptionComponent,
  ZardTableFooterComponent,
] as const;
