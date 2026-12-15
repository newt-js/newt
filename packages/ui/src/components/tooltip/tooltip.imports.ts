import { OverlayModule }    from '@angular/cdk/overlay'
// --------------------------------------------------------
import { UiTooltip }        from './tooltip'
import { UiTooltipContent } from './tooltip'

export const UiTooltipImports = [UiTooltipContent, UiTooltip, OverlayModule] as const
