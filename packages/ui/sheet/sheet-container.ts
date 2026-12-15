import { BasePortalOutlet }        from '@angular/cdk/portal'
import { CdkPortalOutlet }         from '@angular/cdk/portal'
import type { ComponentPortal }    from '@angular/cdk/portal'
import { PortalModule }            from '@angular/cdk/portal'
import type { TemplatePortal }     from '@angular/cdk/portal'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentRef }       from '@angular/core'
import { ElementRef }              from '@angular/core'
import type { EmbeddedViewRef }    from '@angular/core'
import type { EventEmitter }       from '@angular/core'
import { Injector }                from '@angular/core'
import type { TemplateRef }        from '@angular/core'
import type { Type }               from '@angular/core'
import type { ViewContainerRef }   from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { forwardRef }              from '@angular/core'
import { inject }                  from '@angular/core'
import { output }                  from '@angular/core'
import { signal }                  from '@angular/core'
import { viewChild }               from '@angular/core'
import { UiButton }                from '@newt-js/ui/button'
import { noopFn }                  from '@newt-js/ui/core'
import { NgIcon }                  from '@ng-icons/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { UiSheetDescription }      from './sheet'
import { UiSheetFooter }           from './sheet'
import { UiSheetHeader }           from './sheet'
import { UiSheetTitle }            from './sheet'
import { UiSheetHost }             from './sheet-host'
import { SHEET_DURATION }          from './sheet-panel'
import { UiSheetPanel }            from './sheet-panel'
import type { UiSheetRef }         from './sheet-ref'
import type { UiSheetVariants }    from './sheet.variants'

export type OnClickCallback<T> = (instance: T) => false | void | object

export class UiSheetOptions<T, U> {
  cancelIcon?: string
  cancelText?: string | null
  closable?: boolean
  content?: string | TemplateRef<T> | Type<T>
  customClasses?: ClassValue
  data?: U
  description?: string
  /** Animation duration (ms) used when opening and closing. Defaults to 200 (matches CSS transition). */
  duration?: number
  height?: string
  hideFooter?: boolean
  closeOnOutsideClick?: boolean
  okDestructive?: boolean
  okDisabled?: boolean
  okIcon?: string
  okText?: string | null
  onCancel?: EventEmitter<T> | OnClickCallback<T> = noopFn
  onOk?: EventEmitter<T> | OnClickCallback<T> = noopFn
  side?: UiSheetVariants['side'] = 'right'
  size?: UiSheetVariants['size'] = 'default'
  title?: string | TemplateRef<void>
  viewContainerRef?: ViewContainerRef
  width?: string
}

/**
 * What `UiSheetService.create()` attaches to the overlay: the shared `ui-sheet-panel`
 * with a header, the projected content and a footer built from the options.
 *
 * @internal Open sheets through the service; compose `ui-sheet` for the declarative form.
 */
@Component({
  selector: 'ui-sheet-container',
  imports: [
    PortalModule,
    NgIcon,
    UiButton,
    UiSheetPanel,
    UiSheetHeader,
    UiSheetTitle,
    UiSheetDescription,
    UiSheetFooter,
  ],
  template: `
    <ui-sheet-panel
      [side]="config.side ?? 'right'"
      [size]="config.size ?? 'default'"
      [width]="config.width"
      [height]="config.height"
      [closable]="config.closable ?? true"
      [duration]="duration()"
      [state]="state()"
      [ariaLabelledBy]="titleId()"
      [ariaDescribedBy]="descriptionId()"
      [class]="config.customClasses"
      (closeRequested)="cancelTriggered.emit()"
    >
      @if (config.title || config.description) {
        <ui-sheet-header>
          @if (config.title) {
            <ui-sheet-title data-testid="ui-title" [title]="config.title" />
          }
          @if (config.description) {
            <ui-sheet-description data-testid="ui-description" [description]="config.description" />
          }
        </ui-sheet-header>
      }

      <!-- min-h-0 lets the content area shrink below its intrinsic height, so scrollable
           content stays inside the sheet instead of pushing the footer past the viewport. -->
      <main class="flex min-h-0 w-full flex-1 flex-col space-y-4">
        <ng-template cdkPortalOutlet />

        @if (isStringContent()) {
          <!-- Angular sanitizes [innerHTML]: scripts and event handlers are stripped. -->
          <div data-testid="ui-content" [innerHTML]="config.content"></div>
        }
      </main>

      @if (!config.hideFooter) {
        <ui-sheet-footer>
          @if (config.okText !== null) {
            <button
              type="button"
              data-testid="ui-ok-button"
              ui-button
              [variant]="config.okDestructive ? 'destructive' : 'default'"
              [disabled]="config.okDisabled"
              (click)="okTriggered.emit()"
            >
              @if (config.okIcon) {
                @if (isSvgString(config.okIcon)) {
                  <ng-icon [svg]="config.okIcon" class="size-4!" />
                } @else {
                  <ng-icon [name]="config.okIcon" class="size-4!" />
                }
              }
              {{ config.okText ?? 'OK' }}
            </button>
          }

          @if (config.cancelText !== null) {
            <button
              type="button"
              data-testid="ui-cancel-button"
              ui-button
              variant="outline"
              (click)="cancelTriggered.emit()"
            >
              @if (config.cancelIcon) {
                @if (isSvgString(config.cancelIcon)) {
                  <ng-icon [svg]="config.cancelIcon" class="size-4!" />
                } @else {
                  <ng-icon [name]="config.cancelIcon" class="size-4!" />
                }
              }
              {{ config.cancelText ?? 'Cancel' }}
            </button>
          }
        </ui-sheet-footer>
      }
    </ui-sheet-panel>
  `,
  // forwardRef: the decorator runs before the class binding exists, so a bare reference throws
  // "Cannot access before initialization" outside the AOT compiler.
  providers: [{ provide: UiSheetHost, useExisting: forwardRef(() => UiSheetContainer) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { style: 'display: contents' },
  exportAs: 'uiSheetContainer',
})
export class UiSheetContainer<T, U> extends BasePortalOutlet implements UiSheetHost {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  protected readonly config = inject(UiSheetOptions<T, U>)

  /** Element injector of the container, the parent of the injector handed to the projected content. */
  readonly injector = inject(Injector)

  readonly portalOutlet = viewChild.required(CdkPortalOutlet)

  readonly okTriggered = output<void>()
  readonly cancelTriggered = output<void>()

  readonly titleId = signal<string | null>(null)
  readonly descriptionId = signal<string | null>(null)

  protected readonly state = signal<'open' | 'closed'>('open')
  protected readonly duration = computed(() => this.config.duration ?? SHEET_DURATION)
  protected readonly isStringContent = computed(() => typeof this.config.content === 'string')

  sheetRef?: UiSheetRef<T>

  protected isSvgString(icon: string): boolean {
    return /^\s*<svg/i.test(icon)
  }

  requestClose(): void {
    this.cancelTriggered.emit()
  }

  /** Plays the exit transition. The ref disposes the overlay once it finishes. */
  leave(): void {
    this.state.set('closed')
  }

  getNativeElement(): HTMLElement {
    return this.host.nativeElement
  }

  attachComponentPortal<C>(portal: ComponentPortal<C>): ComponentRef<C> {
    if (this.portalOutlet().hasAttached()) {
      throw new Error('Attempting to attach modal content after content is already attached')
    }
    return this.portalOutlet().attachComponentPortal(portal)
  }

  attachTemplatePortal<C>(portal: TemplatePortal<C>): EmbeddedViewRef<C> {
    if (this.portalOutlet().hasAttached()) {
      throw new Error('Attempting to attach modal content after content is already attached')
    }
    return this.portalOutlet().attachTemplatePortal(portal)
  }
}
