import { ZardTableBodyComponent }    from './table.component'
import { ZardTableCaptionComponent } from './table.component'
import { ZardTableCellComponent }    from './table.component'
import { ZardTableComponent }        from './table.component'
import { ZardTableFooterComponent }  from './table.component'
import { ZardTableHeadComponent }    from './table.component'
import { ZardTableHeaderComponent }  from './table.component'
import { ZardTableRowComponent }     from './table.component'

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
