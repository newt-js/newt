import { ZardResizableHandleComponent } from '@/components/resizable/resizable-handle.component'
import { ZardResizablePanelComponent }  from '@/components/resizable/resizable-panel.component'
import { ZardResizableComponent }       from '@/components/resizable/resizable.component'

export const ZardResizableImports = [
  ZardResizableComponent,
  ZardResizableHandleComponent,
  ZardResizablePanelComponent,
] as const;
