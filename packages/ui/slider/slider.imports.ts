import { UiSlider }      from './slider'
import { UiSliderRange } from './slider'
import { UiSliderThumb } from './slider'
import { UiSliderTrack } from './slider'

/** Every part of the slider component, for a template that uses more than one. */
export const UiSliderImports = [
  UiSlider,
  UiSliderTrack,
  UiSliderRange,
  UiSliderThumb,
] as const
