import { ZardSelectGroupComponent }     from '@/components/select/select-group.component'
import { ZardSelectLabelComponent }     from '@/components/select/select-group.component'
import { ZardSelectSeparatorComponent } from '@/components/select/select-group.component'
import { ZardSelectItemComponent }      from '@/components/select/select-item.component'
import { ZardSelectComponent }          from '@/components/select/select.component'

export const ZardSelectImports = [
  ZardSelectComponent,
  ZardSelectGroupComponent,
  ZardSelectItemComponent,
  ZardSelectLabelComponent,
  ZardSelectSeparatorComponent,
] as const;
