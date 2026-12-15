import { Injectable }           from '@angular/core'
import type { EmblaPluginType } from 'embla-carousel'

@Injectable({
  providedIn: 'root',
})
export class UiCarouselPluginsService {
  async createAutoplayPlugin(
    options: {
      delay?: number // ms
      jump?: boolean
      stopOnInteraction?: boolean
      stopOnMouseEnter?: boolean
      playOnInit?: boolean
      rootNode?: (emblaRoot: HTMLElement) => HTMLElement | null
    } = {},
  ) {
    try {
      const AutoplayModule = await import('embla-carousel-autoplay')
      const Autoplay = AutoplayModule.default
      return Autoplay(options)
    } catch (err) {
      console.error('Error loading Autoplay plugin:', err)
      throw new Error('Make sure embla-carousel-autoplay is installed.')
    }
  }

  /** Takes the root as an element; Embla wants a function that returns it. */
  async createAutoplayPluginWithElement(
    options: {
      delay?: number
      jump?: boolean
      stopOnInteraction?: boolean
      stopOnMouseEnter?: boolean
      playOnInit?: boolean
      rootElement?: HTMLElement
    } = {},
  ) {
    const { rootElement, ...restOptions } = options
    const autoplayOptions = {
      ...restOptions,
      ...(rootElement && {
        rootNode: () => rootElement,
      }),
    }

    return this.createAutoplayPlugin(autoplayOptions)
  }

  async createClassNamesPlugin(
    options: {
      selected?: string
      dragging?: string
      draggable?: string
    } = {},
  ): Promise<EmblaPluginType> {
    try {
      const ClassNamesModule = await import('embla-carousel-class-names')
      const ClassNames = ClassNamesModule.default
      return ClassNames(options)
    } catch (err) {
      console.error('Error loading ClassNames plugin:', err)
      throw new Error('Make sure embla-carousel-class-names is installed.')
    }
  }

  async createWheelGesturesPlugin(
    options: {
      wheelDraggingClass?: string
      forceWheelAxis?: 'x' | 'y'
      target?: Element
    } = {},
  ) {
    try {
      const { WheelGesturesPlugin } = await import('embla-carousel-wheel-gestures')
      return WheelGesturesPlugin(options)
    } catch (err) {
      console.error('Error loading WheelGestures plugin:', err)
      throw new Error('Make sure embla-carousel-wheel-gestures is installed.')
    }
  }
}
