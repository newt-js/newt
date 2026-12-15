import { ZardCollapsibleContentComponent } from '@/components/collapsible/collapsible.component'
import { ZardCollapsibleDirective }        from '@/components/collapsible/collapsible.component'
import { ZardCollapsibleTriggerDirective } from '@/components/collapsible/collapsible.component'

export const ZardCollapsibleImports = [
  ZardCollapsibleDirective,
  ZardCollapsibleTriggerDirective,
  ZardCollapsibleContentComponent,
] as const;
