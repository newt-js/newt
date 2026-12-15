import { OverlayModule }        from '@angular/cdk/overlay'
// --------------------------------------------------------
import { ZardTooltipComponent } from './tooltip'
import { ZardTooltipDirective } from './tooltip'

export const ZardTooltipImports = [ZardTooltipComponent, ZardTooltipDirective, OverlayModule] as const;
