import { Directionality }                     from '@angular/cdk/bidi'
import { isPlatformBrowser }                  from '@angular/common'
import { ChangeDetectionStrategy }            from '@angular/core'
import { Component }                          from '@angular/core'
import { DOCUMENT }                           from '@angular/core'
import { DestroyRef }                         from '@angular/core'
import type { ElementRef }                    from '@angular/core'
import { Injector }                           from '@angular/core'
import { PLATFORM_ID }                        from '@angular/core'
import type { TemplateRef }                   from '@angular/core'
import { ViewEncapsulation }                  from '@angular/core'
import { afterNextRender }                    from '@angular/core'
import { afterRenderEffect }                  from '@angular/core'
import { booleanAttribute }                   from '@angular/core'
import { computed }                           from '@angular/core'
import { forwardRef }                         from '@angular/core'
import { inject }                             from '@angular/core'
import { input }                              from '@angular/core'
import { linkedSignal }                       from '@angular/core'
import { output }                             from '@angular/core'
import { signal }                             from '@angular/core'
import { untracked }                          from '@angular/core'
import { viewChild }                          from '@angular/core'
import type { ControlValueAccessor }          from '@angular/forms'
import { NG_VALUE_ACCESSOR }                  from '@angular/forms'
import { UiButton }                           from '@newt-js/ui/button'
import type { UiButtonSize }                  from '@newt-js/ui/button'
import { clamp }                              from '@newt-js/ui/core'
import { mergeClasses }                       from '@newt-js/ui/core'
import { noopFn }                             from '@newt-js/ui/core'
import { UiInput }                            from '@newt-js/ui/input'
import { UiPopover }                          from '@newt-js/ui/popover'
import type { UiPopoverAlign }                from '@newt-js/ui/popover'
import { UiPopoverContent }                   from '@newt-js/ui/popover'
import { NgIcon }                             from '@ng-icons/core'
import { provideIcons }                       from '@ng-icons/core'
import { lucidePipette }                      from '@ng-icons/lucide'
import type { ClassValue }                    from 'clsx'
// --------------------------------------------------------
import type { UiColorFormat }                 from './color-picker.utils'
import type { UiHsva }                        from './color-picker.utils'
import { formatColor }                        from './color-picker.utils'
import { parseColor }                         from './color-picker.utils'
import { toCssColor }                         from './color-picker.utils'
import type { UiColorPickerSize }             from './color-picker.variants'
import { colorPickerAreaVariants }            from './color-picker.variants'
import { colorPickerFillVariants }            from './color-picker.variants'
import { colorPickerFormatGroupVariants }     from './color-picker.variants'
import { colorPickerFormatIndicatorVariants } from './color-picker.variants'
import { colorPickerFormatVariants }          from './color-picker.variants'
import { colorPickerPanelVariants }           from './color-picker.variants'
import { colorPickerPresetVariants }          from './color-picker.variants'
import { colorPickerSwatchVariants }          from './color-picker.variants'
import { colorPickerThumbVariants }           from './color-picker.variants'
import { colorPickerTrackVariants }           from './color-picker.variants'
import { colorPickerTriggerVariants }         from './color-picker.variants'
import { colorPickerVariants }                from './color-picker.variants'

type UiColorChannel = 'area' | 'hue' | 'alpha'

/** The EyeDropper API is Chromium-only and not in every TypeScript DOM lib yet. */
type UiEyeDropper = new () => { open(): Promise<{ sRGBHex: string }> }

/**
 * Shown in the panel while the value is empty: pure red (full saturation and brightness), so every first move
 * picks a visible color. From black, a first hue drag would keep emitting `#000000`, which has no hue to show.
 */
const DEFAULT_COLOR: UiHsva = { h: 0, s: 1, v: 1, a: 1 }

const STEP = 1
const SHIFT_STEP = 10

/** Order of the format tabs above the text field. */
const FORMATS: UiColorFormat[] = ['hex', 'rgb', 'hsl', 'oklch']

/** The hue track's color stops; the direction is added per reading direction. */
const HUE_STOPS = '#f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%'

const ICON_SIZES: Record<UiColorPickerSize, UiButtonSize> = {
  sm: 'icon-sm',
  default: 'icon',
  lg: 'icon-lg',
}

/** Gray and black have no hue of their own, so the current one is kept instead of snapping back to red. */
function keepHue(color: UiHsva, current: UiHsva | undefined): UiHsva {
  return current && (color.s === 0 || color.v === 0) ? { ...color, h: current.h } : color
}

@Component({
  selector: 'ui-color-picker, [ui-color-picker]',
  imports: [UiButton, UiInput, UiPopoverContent, UiPopover, NgIcon],
  template: `
    <button
      ui-button
      type="button"
      variant="outline"
      [attr.id]="inputId() || null"
      [size]="triggerSize()"
      [disabled]="isDisabled()"
      [class]="triggerClasses()"
      [attr.data-empty]="isEmpty() ? 'true' : null"
      [attr.aria-label]="inputId() ? null : 'Choose color, ' + displayText()"
      [uiPopover]="panelTemplate"
      #popoverDirective="uiPopover"
      trigger="click"
      [align]="align()"
      (openChange)="onPopoverOpenChange($event)"
    >
      <span data-slot="color-picker-swatch" [class]="swatchClasses()">
        @if (!isEmpty()) {
          <span
            [class]="fillClasses"
            [style.background-color]="swatchColor()"
            [attr.data-dragging]="dragging() ? '' : null"
          ></span>
        }
      </span>
      @if (showValue()) {
        <span dir="auto" class="data-[empty=true]:text-muted-foreground min-w-0 truncate" [attr.data-empty]="isEmpty()">
          {{ displayText() }}
        </span>
      }
    </button>

    <ng-template #panelTemplate>
      <ui-popover-content aria-label="Choose color" [class]="panelClasses" [attr.data-dragging]="dragging() ? '' : null">
        <div
          #area
          data-slot="color-picker-area"
          role="slider"
          tabindex="0"
          aria-label="Saturation and brightness"
          aria-roledescription="2D slider"
          aria-valuemin="0"
          aria-valuemax="100"
          [attr.aria-valuenow]="percent(color().s)"
          [attr.aria-valuetext]="'Saturation ' + percent(color().s) + '%, brightness ' + percent(color().v) + '%'"
          [class]="areaClasses"
          [style.background-color]="hueColor()"
          [style.background-image]="areaImage()"
          (pointerdown)="onPointerDown($event, 'area')"
          (pointermove)="onPointerMove($event, 'area')"
          (pointerup)="onPointerUp()"
          (pointercancel)="onPointerUp()"
          (keydown)="onKeydown($event, 'area')"
        >
          <span
            [class]="thumbClasses"
            [style.left.%]="inline(color().s) * 100"
            [style.top.%]="(1 - color().v) * 100"
            [style.background-color]="opaqueColor()"
            [attr.data-active]="dragging() === 'area' ? '' : null"
          ></span>
        </div>

        <div class="flex items-center gap-2">
          <div class="flex min-w-0 flex-1 flex-col gap-3">
            <div
              data-slot="color-picker-hue"
              role="slider"
              tabindex="0"
              aria-label="Hue"
              aria-valuemin="0"
              aria-valuemax="360"
              [attr.aria-valuenow]="hue()"
              [attr.aria-valuetext]="hue() + ' degrees'"
              [class]="hueTrackClasses"
              [style.background-image]="hueImage()"
              (pointerdown)="onPointerDown($event, 'hue')"
              (pointermove)="onPointerMove($event, 'hue')"
              (pointerup)="onPointerUp()"
              (pointercancel)="onPointerUp()"
              (keydown)="onKeydown($event, 'hue')"
            >
              <span
                [class]="thumbClasses"
                [style.left.%]="inline(color().h / 360) * 100"
                [style.background-color]="hueColor()"
                [attr.data-active]="dragging() === 'hue' ? '' : null"
              ></span>
            </div>

            @if (alpha()) {
              <div
                data-slot="color-picker-alpha"
                role="slider"
                tabindex="0"
                aria-label="Alpha"
                aria-valuemin="0"
                aria-valuemax="100"
                [attr.aria-valuenow]="percent(color().a)"
                [attr.aria-valuetext]="percent(color().a) + '%'"
                [class]="alphaTrackClasses"
                (pointerdown)="onPointerDown($event, 'alpha')"
                (pointermove)="onPointerMove($event, 'alpha')"
                (pointerup)="onPointerUp()"
                (pointercancel)="onPointerUp()"
                (keydown)="onKeydown($event, 'alpha')"
              >
                <span class="cn-color-picker-track-fill absolute inset-0" [style.background]="alphaBackground()"></span>
                <span
                  [class]="thumbClasses"
                  [style.left.%]="inline(color().a) * 100"
                  [style.background-color]="cssColor()"
                  [attr.data-active]="dragging() === 'alpha' ? '' : null"
                ></span>
              </div>
            }
          </div>
          @if (eyeDropper) {
            <button
              ui-button
              type="button"
              variant="outline"
              size="icon-sm"
              data-slot="color-picker-eyedropper"
              aria-label="Pick a color from the screen"
              class="shrink-0"
              (click)="pickFromScreen()"
            >
              <ng-icon name="lucidePipette" class="cn-color-picker-eyedropper-icon" />
            </button>
          }
        </div>

        @if (showFormatToggle()) {
          <div role="group" aria-label="Color format" data-slot="color-picker-format" [class]="formatGroupClasses">
            <span
              aria-hidden="true"
              data-slot="color-picker-format-indicator"
              [class]="formatIndicatorClasses"
              [style.width]="'calc((100% - 0.25rem) / ' + formats.length + ')'"
              [style.transform]="'translateX(' + formatIndex() * (isRtl() ? -100 : 100) + '%)'"
            ></span>
            @for (format of formats; track format) {
              <button
                type="button"
                [class]="formatClasses"
                [attr.aria-pressed]="format === displayFormat()"
                (click)="displayFormat.set(format)"
              >
                {{ format.toUpperCase() }}
              </button>
            }
          </div>
        }

        <input
          ui-input
          aria-label="Color value"
          dir="ltr"
          spellcheck="false"
          autocomplete="off"
          class="cn-color-picker-input"
          [value]="inputText()"
          (change)="onTextCommit($event)"
          (keydown.enter)="onTextCommit($event)"
        />

        @if (swatches().length) {
          <div data-slot="color-picker-presets" class="cn-color-picker-presets">
            @for (preset of swatches(); track $index) {
              <button
                type="button"
                [class]="presetClasses"
                [attr.aria-label]="preset.value"
                [attr.aria-pressed]="preset.hex === activeHex()"
                (click)="commitParsed(preset.color)"
              >
                <span [class]="fillClasses" [style.background-color]="preset.css"></span>
              </button>
            }
          </div>
        }
      </ui-popover-content>
    </ng-template>
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiColorPicker),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucidePipette })],
  host: {
    'data-slot': 'color-picker',
    '[class]': 'classes()',
    '[attr.data-empty]': "isEmpty() ? 'true' : null",
  },
  exportAs: 'uiColorPicker',
})
export class UiColorPicker implements ControlValueAccessor {
  private readonly document = inject(DOCUMENT)
  private readonly injector = inject(Injector)
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID))
  private readonly directionality = inject(Directionality, { optional: true })

  readonly panelTemplate = viewChild.required<TemplateRef<unknown>>('panelTemplate')
  readonly popoverDirective = viewChild.required<UiPopover>('popoverDirective')
  /** Only resolves while the popover is open: the panel lives in a lazily rendered template. */
  private readonly area = viewChild<ElementRef<HTMLElement>>('area')

  readonly class = input<ClassValue>('')
  /** Applied to the trigger button, so a `<label for="…">` points at something focusable. */
  readonly inputId = input<string>('')
  readonly format = input<UiColorFormat>('hex')
  readonly alpha = input(false, { transform: booleanAttribute })
  readonly presets = input<string[]>([])
  readonly size = input<UiColorPickerSize>('default')
  readonly showValue = input(false, { transform: booleanAttribute })
  readonly showFormatToggle = input(true, { transform: booleanAttribute })
  readonly placeholder = input<string>('Pick a color')
  readonly align = input<UiPopoverAlign>('start')
  readonly value = input<string | null>(null)
  readonly disabled = input(false, { transform: booleanAttribute })

  /** Kept apart from `disabled`, so a `[disabled]="false"` binding cannot re-enable a control the form disabled. */
  private readonly disabledByForm = signal(false)
  protected readonly isDisabled = computed(() => this.disabled() || this.disabledByForm())

  /** Every change, including each frame of a drag. */
  readonly valueChange = output<string>()
  /** Settled changes only: the end of a drag, a key press, a preset, the text field or the eyedropper. */
  readonly colorCommit = output<string>()

  /** Follows `value`; a form writes here, so its writes emit nothing. */
  protected readonly current = linkedSignal(() => this.value())

  private onChange: (value: string | null) => void = noopFn
  private onTouched: () => void = noopFn

  /** The channel being dragged; drives `data-dragging` / `data-active`, which pause or adjust the transitions. */
  protected readonly dragging = signal<UiColorChannel | null>(null)
  /** The dragged element. Measured on every applied frame, since a scroll moves the popover under the pointer. */
  private dragTarget: HTMLElement | null = null
  private dragStartValue: string | null = null
  private pendingPointer: { x: number, y: number } | null = null
  private frame = 0

  protected readonly eyeDropper: UiEyeDropper | undefined = this.isBrowser
    ? (this.document.defaultView as (Window & { EyeDropper?: UiEyeDropper }) | null)?.EyeDropper
    : undefined

  /**
   * The working color. HSV is kept here instead of re-parsed from `value`, otherwise the hue would
   * reset to red every time the color passes through gray or black, where hue is undefined.
   */
  protected readonly color = linkedSignal<string | null, UiHsva>({
    source: this.current,
    computation: (value, previous) => {
      // The value is just the working color written out (usually our own emit echoed back): keep the
      // unrounded working color, so a drag is not snapped to 8-bit steps, and skip parsing it on every frame.
      if (value && previous && untracked(() => this.toText(previous.value)) === value) {
        return previous.value
      }
      const parsed = parseColor(value)
      return parsed ? keepHue(parsed, previous?.value) : (previous?.value ?? DEFAULT_COLOR)
    },
  })

  /** An echoed value is the working color formatted, so it is known valid without parsing it again. */
  protected readonly isEmpty = computed(() => {
    const value = this.current()
    return !value || (this.toText(this.color()) !== value && !parseColor(value))
  })

  protected readonly swatches = computed(() => {
    const alpha = this.alpha()
    return this.presets().flatMap(value => {
      const parsed = parseColor(value)
      if (!parsed) {
        return []
      }
      const color = alpha ? parsed : { ...parsed, a: 1 }
      return [{ value, color, css: toCssColor(color), hex: formatColor(color, 'hex', alpha) }]
    })
  })

  /**
   * Compared against each preset's hex, so the active swatch costs one format per change, not one per preset.
   * Alpha counts only with `alpha`, like in the presets, so an outside value's alpha does not hide the match.
   */
  protected readonly activeHex = computed(() =>
    this.isEmpty() ? null : formatColor(this.color(), 'hex', this.alpha()),
  )

  /** Format of the text field. Starts at `format`; the toggle changes only what is shown, not what is emitted. */
  protected readonly displayFormat = linkedSignal(() => this.format())
  protected readonly formats = FORMATS
  protected readonly formatIndex = computed(() => FORMATS.indexOf(this.displayFormat()))

  protected readonly displayText = computed(() => (this.isEmpty() ? this.placeholder() : this.toText(this.color())))
  protected readonly inputText = computed(() =>
    this.isEmpty() ? '' : formatColor(this.color(), this.displayFormat(), this.alpha()),
  )

  protected readonly hue = computed(() => Math.round(this.color().h))
  protected readonly cssColor = computed(() => toCssColor(this.color()))
  protected readonly opaqueColor = computed(() => toCssColor({ ...this.color(), a: 1 }))
  protected readonly hueColor = computed(() => `hsl(${this.color().h}, 100%, 50%)`)
  protected readonly swatchColor = computed(() => (this.alpha() ? this.cssColor() : this.opaqueColor()))

  /**
   * The horizontal axis of the area and both tracks runs with the reading direction: in RTL, saturation, hue and
   * alpha grow towards the left. Thumbs stay positioned by `left` (mirrored), so their centering is unchanged.
   */
  protected readonly isRtl = computed(() => (this.directionality?.valueSignal() ?? 'ltr') === 'rtl')
  private readonly inlineEnd = computed(() => (this.isRtl() ? 'left' : 'right'))

  protected readonly areaImage = computed(
    () => `linear-gradient(to top, #000, transparent), linear-gradient(to ${this.inlineEnd()}, #fff, transparent)`,
  )

  protected readonly hueImage = computed(() => `linear-gradient(to ${this.inlineEnd()}, ${HUE_STOPS})`)
  protected readonly alphaBackground = computed(
    () => `linear-gradient(to ${this.inlineEnd()}, transparent, ${this.opaqueColor()})`,
  )

  protected readonly classes = computed(() =>
    mergeClasses(colorPickerVariants({ showValue: this.showValue() }), this.class()),
  )

  protected readonly triggerClasses = computed(() => colorPickerTriggerVariants({ showValue: this.showValue() }))
  protected readonly triggerSize = computed(() => (this.showValue() ? this.size() : ICON_SIZES[this.size()]))
  protected readonly swatchClasses = computed(() => colorPickerSwatchVariants({ size: this.size() }))

  protected readonly panelClasses = colorPickerPanelVariants()
  protected readonly areaClasses = colorPickerAreaVariants()
  protected readonly hueTrackClasses = colorPickerTrackVariants({ channel: 'hue' })
  protected readonly alphaTrackClasses = colorPickerTrackVariants({ channel: 'alpha' })
  protected readonly thumbClasses = colorPickerThumbVariants()
  protected readonly presetClasses = colorPickerPresetVariants()
  protected readonly formatGroupClasses = colorPickerFormatGroupVariants()
  protected readonly formatClasses = colorPickerFormatVariants()
  protected readonly formatIndicatorClasses = colorPickerFormatIndicatorVariants()
  protected readonly fillClasses = colorPickerFillVariants()

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancelFrame())

    // A control disabled while the panel is open (a form saving, say) closes it rather than leaving it half alive.
    afterRenderEffect(() => {
      if (this.isDisabled()) {
        untracked(() => {
          this.onPointerUp()
          this.popoverDirective().hide()
        })
      }
    })
  }

  /**
   * Sets the working color and emits it in `format`, once per distinct string. `final: false` is for the
   * frames of a drag, which only emit `colorCommit` once the pointer is released.
   */
  commit(color: UiHsva, { final = true }: { final?: boolean } = {}): void {
    if (this.isDisabled()) {
      return
    }

    const next = this.alpha() ? color : { ...color, a: 1 }
    this.color.set(next)

    const formatted = this.toText(next)
    if (formatted === this.current()) {
      return
    }

    this.current.set(formatted)
    this.onChange(formatted)
    this.valueChange.emit(formatted)
    if (final) {
      this.colorCommit.emit(formatted)
    }
  }

  /**
   * Commits a color read from outside the drag (text field, preset, eyedropper). Such a gray carries no hue of
   * its own, so the current one is kept. Drags call `commit` directly: they set the hue on purpose.
   */
  protected commitParsed(color: UiHsva): void {
    this.commit(keepHue(color, this.color()))
  }

  /** A position along the inline axis (0 at the start, 1 at the end) as a fraction from the physical left. */
  protected inline(fraction: number): number {
    return this.isRtl() ? 1 - fraction : fraction
  }

  protected percent(fraction: number): number {
    return Math.round(fraction * 100)
  }

  protected async pickFromScreen(): Promise<void> {
    if (!this.eyeDropper || this.isDisabled()) {
      return
    }

    try {
      const { sRGBHex } = await new this.eyeDropper().open()
      const parsed = parseColor(sRGBHex)
      if (parsed) {
        this.commitParsed(parsed)
      }
    } catch {
      // Dismissed with Escape: nothing to apply.
    }
  }

  protected onPointerDown(event: PointerEvent, channel: UiColorChannel): void {
    if (this.isDisabled() || event.button !== 0) {
      return
    }

    const element = event.currentTarget as HTMLElement
    element.focus()
    element.setPointerCapture?.(event.pointerId)
    this.dragging.set(channel)
    this.dragTarget = element
    this.dragStartValue = this.current()
    this.updateFromPointer(event.clientX, event.clientY)
  }

  /** Pointer events can fire far more often than the screen repaints, so moves are applied once per frame. */
  protected onPointerMove(event: PointerEvent, channel: UiColorChannel): void {
    if (this.dragging() !== channel) {
      return
    }

    this.pendingPointer = { x: event.clientX, y: event.clientY }
    this.frame ||= requestAnimationFrame(() => this.flushPointer())
  }

  protected onPointerUp(): void {
    if (!this.dragging()) {
      return
    }

    this.flushPointer()
    this.dragging.set(null)
    this.dragTarget = null

    const value = this.current()
    if (value !== null && value !== this.dragStartValue) {
      this.colorCommit.emit(value)
    }
  }

  protected onKeydown(event: KeyboardEvent, channel: UiColorChannel): void {
    // Alt/Ctrl/Cmd + arrow belong to the browser and the OS (history, word jumps), not to the slider.
    if (this.isDisabled() || event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    const next = this.colorForKey(event, channel)
    if (!next) {
      return
    }

    event.preventDefault()
    this.commit(next)
  }

  protected onTextCommit(event: Event): void {
    const field = event.target as HTMLInputElement
    // Already showing the current color: nothing was typed. This is also Chrome's `change` right after a
    // handled Enter, which would otherwise re-read the rounded text (an HSL tab turning #123456 into #123354).
    if (field.value === this.inputText()) {
      return
    }

    const parsed = parseColor(field.value)
    if (parsed) {
      this.commitParsed(parsed)
    }

    // Normalizes valid input (`#FFF` → `#ffffff`) and reverts invalid input to the current color.
    field.value = this.inputText()
  }

  protected onPopoverOpenChange(open: boolean): void {
    if (!open) {
      this.onPointerUp()
      this.onTouched()
      return
    }

    // The panel is only created once the popover renders, hence the deferral.
    afterNextRender(() => this.area()?.nativeElement.focus(), { injector: this.injector })
  }

  private toText(color: UiHsva): string {
    return formatColor(color, this.format(), this.alpha())
  }

  private flushPointer(): void {
    this.cancelFrame()
    const pending = this.pendingPointer
    this.pendingPointer = null
    if (pending) {
      this.updateFromPointer(pending.x, pending.y)
    }
  }

  private cancelFrame(): void {
    if (this.frame) {
      cancelAnimationFrame(this.frame)
      this.frame = 0
    }
  }

  private updateFromPointer(clientX: number, clientY: number): void {
    const channel = this.dragging()
    if (!this.dragTarget || !channel) {
      return
    }

    const rect = this.dragTarget.getBoundingClientRect()
    const x = rect.width ? this.inline(clamp((clientX - rect.left) / rect.width, [0, 1])) : 0
    const y = rect.height ? clamp((clientY - rect.top) / rect.height, [0, 1]) : 0
    const color = this.color()

    switch (channel) {
      case 'area':
        this.commit({ ...color, s: x, v: 1 - y }, { final: false })
        break
      case 'hue':
        this.commit({ ...color, h: x * 360 }, { final: false })
        break
      case 'alpha':
        this.commit({ ...color, a: x }, { final: false })
        break
    }
  }

  /** The color a key leads to, or `null` for keys the slider does not handle. */
  private colorForKey(event: KeyboardEvent, channel: UiColorChannel): UiHsva | null {
    const { key } = event
    const color = this.color()
    const delta = this.keyDelta(key, event.shiftKey ? SHIFT_STEP : STEP)

    if (channel === 'area') {
      if (key === 'Home' || key === 'End') {
        return { ...color, s: key === 'Home' ? 0 : 1 }
      }
      if (!delta) {
        return null
      }
      const s = clamp(this.percent(color.s) + delta.x, [0, 100])
      const v = clamp(this.percent(color.v) + delta.y, [0, 100])
      return { ...color, s: s / 100, v: v / 100 }
    }

    const max = channel === 'hue' ? 360 : 100
    const current = channel === 'hue' ? this.hue() : this.percent(color.a)
    let next: number
    if (key === 'Home' || key === 'End') {
      next = key === 'Home' ? 0 : max
    } else if (delta) {
      next = clamp(current + (delta.x || delta.y), [0, max])
    } else {
      return null
    }
    return channel === 'hue' ? { ...color, h: next } : { ...color, a: next / 100 }
  }

  /**
   * Up increases and down decreases; left/right follow the reading direction (in RTL, left increases), like
   * `ui-slider`. PageUp/PageDown move by the large step. In the area, x is saturation and y is brightness.
   */
  private keyDelta(key: string, step: number): { x: number, y: number } | null {
    const towardsEnd = this.isRtl() ? -step : step
    switch (key) {
      case 'ArrowRight':
        return { x: towardsEnd, y: 0 }
      case 'ArrowLeft':
        return { x: -towardsEnd, y: 0 }
      case 'ArrowUp':
        return { x: 0, y: step }
      case 'ArrowDown':
        return { x: 0, y: -step }
      case 'PageUp':
        return { x: 0, y: SHIFT_STEP }
      case 'PageDown':
        return { x: 0, y: -SHIFT_STEP }
      default:
        return null
    }
  }

  writeValue(value: string | null): void {
    this.current.set(value || null)
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.onChange = fn
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled)
  }
}
