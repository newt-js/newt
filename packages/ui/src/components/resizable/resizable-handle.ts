import { Directionality }                   from '@angular/cdk/bidi'
import { ChangeDetectionStrategy }          from '@angular/core'
import { Component }                        from '@angular/core'
import { ViewEncapsulation }                from '@angular/core'
import type { WritableSignal }              from '@angular/core'
import { booleanAttribute }                 from '@angular/core'
import { computed }                         from '@angular/core'
import { inject }                           from '@angular/core'
import { input }                            from '@angular/core'
import { signal }                           from '@angular/core'
import type { ClassValue }                  from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                     from '../../utils/merge-classes'
import { UiResizable }                      from './resizable'
import { resizableHandleIndicatorVariants } from './resizable.variants'
import { resizableHandleVariants }          from './resizable.variants'

@Component({
  selector: 'ui-resizable-handle, [ui-resizable-handle]',
  template: `
    @if (withHandle()) {
      <div [class]="handleClasses"></div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'resizable-handle',
    role: 'separator',
    '[class]': 'classes()',
    '[attr.tabindex]': 'disabled() ? null : 0',
    '[attr.aria-orientation]': 'layout()',
    '[attr.aria-disabled]': 'disabled()',
    '[attr.data-separator]': 'dataSeparator()',
    '(mouseenter)': 'handleMouseHover(true)',
    '(mouseleave)': 'handleMouseHover(false)',
    '(mousedown)': 'handleMouseDown($event)',
    '(mouseup)': 'handleMouseUp()',
    '(touchstart)': 'handleTouchStart($event)',
    '(touchend)': 'handleTouchEnd()',
    '(keydown.{arrowleft,arrowright,arrowup,arrowdown,home,end,enter,space}.prevent)': 'handleKeyDown($event)',
  },
  exportAs: 'uiResizableHandle',
})
export class UiResizableHandle {
  private readonly resizable = inject(UiResizable, { optional: true })
  // Optional: only horizontal arrow keys depend on it. In RTL the first panel sits on the right.
  private readonly directionality = inject(Directionality, { optional: true })

  readonly withHandle = input(false, { transform: booleanAttribute })
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly handleIndex = input<number>(0)
  readonly class = input<ClassValue>('')

  protected isMouseDown = false

  protected readonly layout = computed(() => {
    if (this.resizable) {
      const groupOrientation = this.resizable.layout()
      return groupOrientation === 'horizontal' ? 'vertical' : 'horizontal'
    }
    return 'vertical'
  })

  protected readonly classes = computed(() =>
    mergeClasses(
      resizableHandleVariants({
        layout: this.layout(),
        disabled: this.disabled(),
      }),
      this.class(),
    ),
  )

  protected readonly dataSeparator: WritableSignal<'inactive' | 'active' | 'hover'> = signal('inactive')

  protected readonly handleClasses = resizableHandleIndicatorVariants()

  handleMouseDown(event: MouseEvent): void {
    if (!this.canResize() || !this.resizable) {
      return
    }
    this.isMouseDown = true
    this.dataSeparator.set('active')
    this.resizable.startResize(this.handleIndex(), event)
  }

  handleMouseUp(): void {
    this.isMouseDown = false
    this.dataSeparator.set('inactive')
  }

  handleMouseHover(isHover: boolean): void {
    if (this.disabled() || !this.resizable || this.isMouseDown) {
      return
    }
    this.dataSeparator.update(() => (isHover ? 'hover' : 'inactive'))
  }

  handleTouchStart(event: TouchEvent): void {
    if (!this.canResize() || !this.resizable) {
      return
    }
    this.resizable.startResize(this.handleIndex(), event)
  }

  handleTouchEnd(): void {
    if (this.disabled() || !this.resizable) {
      return
    }
    this.dataSeparator.set('inactive')
  }

  private canResize(): boolean {
    if (this.disabled() || !this.resizable) {
      return false
    }
    const panels = this.resizable.panels()
    const handleIndex = this.handleIndex()
    return !!panels[handleIndex]?.resizable() && !!panels[handleIndex + 1]?.resizable()
  }

  handleKeyDown(event: Event): void {
    if (this.disabled() || !this.resizable) {
      return
    }
    const { key, shiftKey } = event as KeyboardEvent

    const panels = this.resizable.panels()
    const handleIndex = this.handleIndex()
    const layout = this.layout()

    let delta = 0
    const step = shiftKey ? 10 : 1
    // The first panel is on the right in RTL, so ArrowLeft grows it (and ArrowRight shrinks it).
    const horizontalStep = this.directionality?.value === 'rtl' ? -step : step

    switch (key) {
      case 'ArrowLeft':
        if (layout === 'vertical') {
          delta = -horizontalStep
        }
        break
      case 'ArrowRight':
        if (layout === 'vertical') {
          delta = horizontalStep
        }
        break
      case 'ArrowUp':
        if (layout === 'horizontal') {
          delta = -step
        }
        break
      case 'ArrowDown':
        if (layout === 'horizontal') {
          delta = step
        }
        break
      case 'Home':
        this.moveToExtreme(true)
        break
      case 'End':
        this.moveToExtreme(false)
        break
      case 'Enter':
      case ' ':
        if (panels[handleIndex]?.collapsible() || panels[handleIndex + 1]?.collapsible()) {
          const collapsibleIndex = panels[handleIndex]?.collapsible() ? handleIndex : handleIndex + 1
          this.resizable.collapsePanel(collapsibleIndex)
        }
        break
      default:
        break
    }

    if (delta !== 0) {
      this.adjustSizes(delta)
    }
  }

  private adjustSizes(delta: number): void {
    if (!this.resizable) {
      return
    }

    const panels = this.resizable.panels()
    const handleIndex = this.handleIndex()
    const sizes = [...this.resizable.panelSizes()]

    const leftPanel = panels[handleIndex]
    const rightPanel = panels[handleIndex + 1]

    if (!leftPanel || !rightPanel) {
      return
    }

    const containerSize = this.resizable.getContainerSize()
    const { leftMin, leftMax, rightMin, rightMax } = this.normalizeMinMax(
      this.resizable.convertToPercentage(leftPanel.min(), containerSize),
      this.resizable.convertToPercentage(leftPanel.max(), containerSize),
      this.resizable.convertToPercentage(rightPanel.min(), containerSize),
      this.resizable.convertToPercentage(rightPanel.max(), containerSize),
    )

    let newLeftSize = sizes[handleIndex] + delta
    let newRightSize = sizes[handleIndex + 1] - delta

    newLeftSize = Math.max(leftMin, Math.min(leftMax, newLeftSize))
    newRightSize = Math.max(rightMin, Math.min(rightMax, newRightSize))

    const totalSize = newLeftSize + newRightSize
    const originalTotal = sizes[handleIndex] + sizes[handleIndex + 1]

    if (Math.abs(totalSize - originalTotal) < 0.01) {
      sizes[handleIndex] = newLeftSize
      sizes[handleIndex + 1] = newRightSize

      this.resizable.panelSizes.set(sizes)
      this.resizable.updatePanelStyles()
      this.resizable.resize.emit({
        sizes,
        layout: this.resizable.layout() ?? 'horizontal',
      })
    }
  }

  private moveToExtreme(toMin: boolean): void {
    if (!this.resizable) {
      return
    }

    const panels = this.resizable.panels()
    const handleIndex = this.handleIndex()
    const sizes = [...this.resizable.panelSizes()]

    const leftPanel = panels[handleIndex]
    const rightPanel = panels[handleIndex + 1]

    if (!leftPanel || !rightPanel) {
      return
    }

    const containerSize = this.resizable.getContainerSize()
    const { leftMin, leftMax, rightMin, rightMax } = this.normalizeMinMax(
      this.resizable.convertToPercentage(leftPanel.min(), containerSize),
      this.resizable.convertToPercentage(leftPanel.max(), containerSize),
      this.resizable.convertToPercentage(rightPanel.min(), containerSize),
      this.resizable.convertToPercentage(rightPanel.max(), containerSize),
    )

    const totalSize = sizes[handleIndex] + sizes[handleIndex + 1]

    if (toMin) {
      sizes[handleIndex] = leftMin
      sizes[handleIndex + 1] = Math.min(totalSize - leftMin, rightMax)
    } else {
      sizes[handleIndex] = Math.min(totalSize - rightMin, leftMax)
      sizes[handleIndex + 1] = rightMin
    }

    this.resizable.panelSizes.set(sizes)
    this.resizable.updatePanelStyles()
    this.resizable.resize.emit({
      sizes,
      layout: this.resizable.layout() ?? 'horizontal',
    })
  }

  private normalizeMinMax(
    leftMin: number,
    leftMax: number,
    rightMin: number,
    rightMax: number,
  ): { leftMin: number, leftMax: number, rightMin: number, rightMax: number } {
    if (leftMax < leftMin) {
      const temp = leftMax
      leftMax = leftMin
      leftMin = temp
    }

    if (rightMax < rightMin) {
      const temp = rightMax
      rightMax = rightMin
      rightMin = temp
    }

    return { leftMin, leftMax, rightMin, rightMax }
  }
}
