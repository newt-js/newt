import { ZardTooltipComponent } from '@/components/tooltip/tooltip'
import { ZardTooltipDirective } from '@/components/tooltip/tooltip'
import { OverlayModule }        from '@angular/cdk/overlay'

export const ZardTooltipImports = [ZardTooltipComponent, ZardTooltipDirective, OverlayModule] as const;
