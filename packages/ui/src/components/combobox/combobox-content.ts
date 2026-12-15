import { Directionality }                         from '@angular/cdk/bidi'
import type { ConnectedPosition }                 from '@angular/cdk/overlay'
import type { FlexibleConnectedPositionStrategy } from '@angular/cdk/overlay'
import { Overlay }                                from '@angular/cdk/overlay'
import { OverlayPositionBuilder }                 from '@angular/cdk/overlay'
import type { OverlayRef }                        from '@angular/cdk/overlay'
import { TemplatePortal }                         from '@angular/cdk/portal'
import { isPlatformBrowser }                      from '@angular/common'
import { ChangeDetectionStrategy }                from '@angular/core'
import { Component }                              from '@angular/core'
import { DestroyRef }                             from '@angular/core'
import { ElementRef }                             from '@angular/core'
import type { OnDestroy }                         from '@angular/core'
import { PLATFORM_ID }                            from '@angular/core'
import type { TemplateRef }                       from '@angular/core'
import { ViewContainerRef }                       from '@angular/core'
import { ViewEncapsulation }                      from '@angular/core'
import { computed }                               from '@angular/core'
import { effect }                                 from '@angular/core'
import { inject }                                 from '@angular/core'
import { input }                                  from '@angular/core'
import { numberAttribute }                        from '@angular/core'
import { signal }                                 from '@angular/core'
import { viewChild }                              from '@angular/core'
import { takeUntilDestroyed }                     from '@angular/core/rxjs-interop'
import type { ClassValue }                        from 'clsx'
import { filter }                                 from 'rxjs'
// --------------------------------------------------------
import { mergeClasses }                           from '../../utils/merge-classes'
import type { UiComboboxAlign }                   from './combobox.types'
import type { UiComboboxPhysicalSide }            from './combobox.types'
import { UiComboboxRoot }                         from './combobox.types'
import type { UiComboboxSide }                    from './combobox.types'
import { comboboxContentVariants }                from './combobox.variants'
import { comboboxEmptyVariants }                  from './combobox.variants'
import { comboboxListVariants }                   from './combobox.variants'
import { comboboxSeparatorVariants }              from './combobox.variants'

@Component({
  selector: 'ui-combobox-list, [ui-combobox-list]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'listbox',
    'data-slot': 'combobox-list',
    '[attr.aria-multiselectable]': 'root.multiple() ? "true" : null',
    '[attr.data-empty]': 'isEmpty() ? "" : null',
    '[class]': 'classes()',
    '[id]': 'root.listboxId',
  },
  exportAs: 'uiComboboxList',
})
export class UiComboboxList {
  protected readonly root = inject(UiComboboxRoot)

  readonly class = input<ClassValue>('')

  protected readonly isEmpty = computed(() => this.root.visibleItems().length === 0)
  protected readonly classes = computed(() => mergeClasses(comboboxListVariants(), this.class()))
}

@Component({
  selector: 'ui-combobox-empty, [ui-combobox-empty]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'combobox-empty',
    '[class]': 'classes()',
  },
  exportAs: 'uiComboboxEmpty',
})
export class UiComboboxEmpty {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(comboboxEmptyVariants(), this.class()))
}

@Component({
  selector: 'ui-combobox-separator, [ui-combobox-separator]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'separator',
    'aria-orientation': 'horizontal',
    'data-slot': 'combobox-separator',
    '[class]': 'classes()',
  },
  exportAs: 'uiComboboxSeparator',
})
export class UiComboboxSeparator {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(comboboxSeparatorVariants(), this.class()))
}

@Component({
  selector: 'ui-combobox-content',
  template: `
    <ng-template #popupTemplate>
      <div class="isolate z-50">
        <div
          role="presentation"
          data-slot="combobox-content"
          [attr.data-align]="alignValue()"
          [attr.data-chips]="isChips() ? 'true' : null"
          [attr.data-empty]="isEmpty() ? '' : null"
          [attr.data-side]="resolvedSide()"
          [attr.data-state]="root.open() ? 'open' : 'closed'"
          [class]="popupClasses()"
          [style.--ui-combobox-anchor-width]="anchorWidth()"
          [style.--ui-combobox-available-height]="availableHeight()"
          [style.--ui-combobox-available-width]="availableWidth()"
          [style.--ui-combobox-transform-origin]="transformOrigin()"
          (keydown)="root.handleKeydown($event)"
          (mousedown)="onMousedown($event)"
        >
          <ng-content />
        </div>
      </div>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'contents',
    'data-slot': 'combobox-content-anchor',
  },
  exportAs: 'uiComboboxContent',
})
export class UiComboboxContent implements OnDestroy {
  protected readonly root = inject(UiComboboxRoot)
  private readonly destroyRef = inject(DestroyRef)
  private readonly overlay = inject(Overlay)
  private readonly overlayPositionBuilder = inject(OverlayPositionBuilder)
  private readonly platformId = inject(PLATFORM_ID)
  private readonly viewContainerRef = inject(ViewContainerRef)
  // Optional: the direction of the anchor, which is where the overlay content takes its `dir` from.
  private readonly directionality = inject(Directionality, { optional: true })

  readonly class = input<ClassValue>('')
  readonly anchor = input<ElementRef<HTMLElement> | HTMLElement | null>(null)
  readonly side = input<UiComboboxSide | null>(null)
  readonly align = input<UiComboboxAlign | null>(null)
  readonly sideOffset = input<number | null, number | string | null | undefined>(null, {
    transform: nullableNumberAttribute,
  })

  readonly alignOffset = input<number | null, number | string | null | undefined>(null, {
    transform: nullableNumberAttribute,
  })

  private readonly popupTemplate = viewChild.required<TemplateRef<void>>('popupTemplate')

  private overlayRef?: OverlayRef
  private portal?: TemplatePortal
  private positionStrategy?: FlexibleConnectedPositionStrategy

  protected readonly resolvedSide = signal<UiComboboxPhysicalSide>('bottom')
  protected readonly anchorWidth = signal('0px')
  protected readonly availableWidth = signal('0px')
  protected readonly availableHeight = signal('0px')

  protected readonly sideValue = computed(() => this.side() ?? this.root.side())
  protected readonly alignValue = computed(() => this.align() ?? this.root.align())
  protected readonly sideOffsetValue = computed(() => this.sideOffset() ?? this.root.sideOffset())
  protected readonly alignOffsetValue = computed(() => this.alignOffset() ?? this.root.alignOffset())

  protected readonly isEmpty = computed(() => this.root.visibleItems().length === 0)
  protected readonly isChips = computed(() => this.anchor() !== null || this.root.hasChips())

  protected readonly transformOrigin = computed(() => {
    const align = this.alignValue()
    const side = this.resolvedSide()
    if (side === 'left' || side === 'right') {
      const vertical = align === 'center' ? 'center' : align === 'end' ? 'bottom' : 'top'
      return `${vertical} ${side === 'left' ? 'right' : 'left'}`
    }
    const block = side === 'bottom' ? 'top' : 'bottom'
    // `start`/`end` are logical: the start edge is the physical right in RTL.
    const inline = align === 'center' ? 'center' : (align === 'start') !== this.isRtl() ? 'left' : 'right'
    return `${block} ${inline}`
  })

  protected readonly popupClasses = computed(() => mergeClasses(comboboxContentVariants(), this.class()))

  constructor() {
    effect(() => {
      if (this.root.open()) {
        this.attach()
      } else {
        this.detach()
      }
    })

    // A `[dir]` switch while the panel is open closes it: it reopens with the new direction.
    this.directionality?.change.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.overlayRef?.setDirection(this.direction())
      if (this.root.open()) {
        this.root.closePanel()
      }
    })
  }

  private direction(): 'ltr' | 'rtl' {
    // The signal keeps `transformOrigin` (a computed) in step with a `[dir]` switch.
    return this.directionality?.valueSignal() ?? 'ltr'
  }

  private isRtl(): boolean {
    return this.direction() === 'rtl'
  }

  ngOnDestroy(): void {
    this.overlayRef?.dispose()
    this.overlayRef = undefined
  }

  private resolveAnchor(): HTMLElement | null {
    const own = this.anchor()
    if (own) {
      return own instanceof ElementRef ? own.nativeElement : own
    }
    return this.root.anchorElement()
  }

  private attach(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return
    }

    const anchor = this.resolveAnchor()
    if (!anchor) {
      return
    }

    this.resolvedSide.set(this.physicalSide(this.sideValue()))
    this.createOverlay(anchor)

    if (!this.overlayRef || this.overlayRef.hasAttached()) {
      return
    }

    this.overlayRef.setDirection(this.direction())
    this.positionStrategy?.setOrigin(anchor).withPositions(this.connectedPositions())
    this.updateMeasurements()

    this.portal ??= new TemplatePortal(this.popupTemplate(), this.viewContainerRef)
    this.overlayRef.attach(this.portal)
    this.updateMeasurements()
  }

  private detach(): void {
    if (this.overlayRef?.hasAttached()) {
      this.overlayRef.detach()
    }
  }

  private createOverlay(anchor: HTMLElement): void {
    if (this.overlayRef) {
      return
    }

    this.positionStrategy = this.overlayPositionBuilder
      .flexibleConnectedTo(anchor)
      .withPositions(this.connectedPositions())
      .withFlexibleDimensions(false)
      .withPush(false)

    this.overlayRef = this.overlay.create({
      positionStrategy: this.positionStrategy,
      direction: this.direction(),
      hasBackdrop: false,
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
    })

    this.positionStrategy.positionChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(change => {
      const pair = change.connectionPair
      if (pair.originY !== pair.overlayY) {
        this.resolvedSide.set(pair.originY === 'top' ? 'top' : 'bottom')
      } else {
        // Horizontal pairs: `start` is the physical left in LTR and the physical right in RTL.
        const startSide = this.isRtl() ? 'right' : 'left'
        this.resolvedSide.set(pair.originX === 'start' ? startSide : startSide === 'left' ? 'right' : 'left')
      }
      this.updateMeasurements()
    })

    this.overlayRef
      .outsidePointerEvents()
      .pipe(
        filter(event => !this.isInsideCombobox(event.target)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.root.closePanel())
  }

  private isInsideCombobox(target: EventTarget | null): boolean {
    if (!(target instanceof Node)) {
      return false
    }

    const anchor = this.resolveAnchor()
    return !!anchor?.contains(target)
  }

  private physicalSide(side: UiComboboxSide): UiComboboxPhysicalSide {
    if (side === 'inline-start') return this.isRtl() ? 'right' : 'left'
    if (side === 'inline-end') return this.isRtl() ? 'left' : 'right'
    return side
  }

  /** The panel beside the anchor: the preferred side first, then the opposite one. */
  private sidewaysPositions(side: UiComboboxSide, align: UiComboboxAlign): ConnectedPosition[] {
    const rtl = this.isRtl()
    const vertical = { start: 'top', center: 'center', end: 'bottom' } as const
    const offset = this.sideOffsetValue()
    const alignOffset = this.alignOffsetValue()
    const beside = (onLeft: boolean): ConnectedPosition => {
      // CDK `start` is the physical left in LTR and the physical right in RTL.
      const cdkStart = onLeft !== rtl
      return {
        originX: cdkStart ? 'start' : 'end',
        originY: vertical[align],
        overlayX: cdkStart ? 'end' : 'start',
        overlayY: vertical[align],
        offsetX: onLeft ? -offset : offset,
        ...(alignOffset !== 0 ? { offsetY: align === 'end' ? -alignOffset : alignOffset } : {}),
      }
    }
    const onLeft = this.physicalSide(side) === 'left'
    return [beside(onLeft), beside(!onLeft)]
  }

  private connectedPositions(): ConnectedPosition[] {
    const align = this.alignValue()
    const side = this.sideValue()
    if (side !== 'top' && side !== 'bottom') {
      return this.sidewaysPositions(side, align)
    }
    const x = align === 'center' ? 'center' : align === 'end' ? 'end' : 'start'
    const sideOffset = this.sideOffsetValue()
    // `offsetX` is physical while `start`/`end` follow the direction, so the align offset is mirrored.
    const alignOffset = this.isRtl() ? -this.alignOffsetValue() : this.alignOffsetValue()

    const below: ConnectedPosition = {
      originX: x,
      originY: 'bottom',
      overlayX: x,
      overlayY: 'top',
      offsetX: alignOffset,
      offsetY: sideOffset,
    }
    const above: ConnectedPosition = {
      originX: x,
      originY: 'top',
      overlayX: x,
      overlayY: 'bottom',
      offsetX: alignOffset,
      offsetY: -sideOffset,
    }

    return this.sideValue() === 'top' ? [above, below] : [below, above]
  }

  private updateMeasurements(): void {
    const anchor = this.resolveAnchor()
    if (!anchor || !isPlatformBrowser(this.platformId)) {
      return
    }

    const rect = anchor.getBoundingClientRect()
    const offset = this.sideOffsetValue()
    const viewportHeight = window.innerHeight || 0
    const viewportWidth = window.innerWidth || 0
    const align = this.alignValue()

    const resolved = this.resolvedSide()
    const sideways = resolved === 'left' || resolved === 'right'
    const height = sideways
      ? viewportHeight
      : resolved === 'bottom'
        ? viewportHeight - rect.bottom - offset
        : rect.top - offset
    // The start edge is the physical right in RTL, so the room it grows into is measured from the other side.
    const growsRight = (align === 'start') !== this.isRtl()
    const width = sideways
      ? resolved === 'left'
        ? rect.left - offset
        : viewportWidth - rect.right - offset
      : align === 'center'
        ? viewportWidth
        : growsRight
          ? viewportWidth - rect.left
          : rect.right

    this.anchorWidth.set(`${Math.round(anchor.offsetWidth || rect.width)}px`)
    this.availableHeight.set(`${Math.max(Math.round(height), 0)}px`)
    this.availableWidth.set(`${Math.max(Math.round(width), 0)}px`)
  }

  /** Prevents the popup from stealing the focus away from the combobox input. */
  protected onMousedown(event: MouseEvent): void {
    event.preventDefault()
  }
}

function nullableNumberAttribute(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  return numberAttribute(value)
}
