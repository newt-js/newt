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
import { provideIcons }            from '@ng-icons/core'
import { lucideX }                 from '@ng-icons/lucide'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { UiDrawerDescription }     from './drawer'
import { UiDrawerFooter }          from './drawer'
import { UiDrawerHeader }          from './drawer'
import { UiDrawerTitle }           from './drawer'
import { UiDrawerHost }            from './drawer-host'
import { UiDrawerPanel }           from './drawer-panel'
import { DRAWER_DURATION }         from './drawer.utils'
import type { UiDrawerSnapPoint }  from './drawer.utils'
import type { UiDrawerPlacement }  from './drawer.variants'

export type OnClickCallback<T> = (instance: T) => false | void | object

/** Configuration accepted by {@link UiDrawerService.create}. */
export class UiDrawerOptions<T, U> {
  cancelIcon?: string
  cancelText?: string | null
  /** Whether to show the close button in the corner. */
  closable?: boolean
  content?: string | TemplateRef<T> | Type<T>
  customClasses?: ClassValue
  data?: U
  description?: string | TemplateRef<void>
  /** Whether swipe, mask and Escape can close the drawer. */
  dismissible?: boolean
  /** Animation duration (ms) used when closing. Defaults to 450 (matches the CSS transition). */
  duration?: number
  /** Renders the swipe handle. */
  handle?: boolean
  hideFooter?: boolean
  /** Renders the backdrop and traps the page behind the drawer. Set false for a non-modal drawer. */
  mask?: boolean
  maskClosable?: boolean
  okDestructive?: boolean
  okDisabled?: boolean
  okIcon?: string
  okText?: string | null
  onCancel?: EventEmitter<T> | OnClickCallback<T> = noopFn
  onOk?: EventEmitter<T> | OnClickCallback<T> = noopFn
  placement?: UiDrawerPlacement = 'bottom'
  snapPoint?: UiDrawerSnapPoint
  snapPoints?: readonly UiDrawerSnapPoint[]
  title?: string | TemplateRef<void>
  viewContainerRef?: ViewContainerRef
}

/**
 * What {@link UiDrawerService} attaches to the overlay: the configured header, content and footer
 * around the drawer panel.
 *
 * @internal
 */
@Component({
  selector: 'ui-drawer-container',
  imports: [
    NgIcon,
    PortalModule,
    UiButton,
    UiDrawerDescription,
    UiDrawerFooter,
    UiDrawerHeader,
    UiDrawerPanel,
    UiDrawerTitle,
  ],
  template: `
    <ui-drawer-panel
      [placement]="placement()"
      [snapPoints]="config.snapPoints"
      [snapPoint]="snapPoint()"
      (snapPointChange)="snapPoint.set($event)"
      [dismissible]="dismissible()"
      [handle]="config.handle"
      [modal]="config.mask ?? true"
      [state]="state()"
      [duration]="duration()"
      [labelledBy]="titleId()"
      [describedBy]="descriptionId()"
      [class]="config.customClasses"
      (closeRequested)="requestClose()"
    >
      <div class="relative flex min-h-0 w-full flex-1 flex-col">
        @if (config.closable ?? true) {
          <button
            type="button"
            data-testid="ui-close-header-button"
            ui-button
            variant="ghost"
            size="icon-sm"
            class="absolute end-3 top-3"
            (click)="cancelTriggered.emit()"
          >
            <ng-icon name="lucideX" class="size-4!" />
            <span class="sr-only">Close</span>
          </button>
        }

        @if (config.title || config.description) {
          <ui-drawer-header>
            @if (config.title) {
              <ui-drawer-title data-testid="ui-title" [title]="config.title" />
            }
            @if (config.description) {
              <p ui-drawer-description data-testid="ui-description" [description]="config.description"></p>
            }
          </ui-drawer-header>
        }

        <!-- min-h-0 lets the content area shrink below its intrinsic height, so scrollable
           content stays inside the drawer instead of pushing the footer past the viewport. -->
        <main [class]="contentClasses">
          <ng-template cdkPortalOutlet />

          @if (isStringContent()) {
            <!-- Angular sanitizes [innerHTML]: scripts and event handlers are stripped. -->
            <div data-testid="ui-content" [innerHTML]="config.content"></div>
          }
        </main>

        @if (!config.hideFooter) {
          <ui-drawer-footer>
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
          </ui-drawer-footer>
        }
      </div>
    </ui-drawer-panel>
  `,
  // forwardRef: the decorator runs before the class binding exists, so a bare reference throws
  // "Cannot access before initialization" outside the AOT compiler.
  providers: [{ provide: UiDrawerHost, useExisting: forwardRef(() => UiDrawerContainer) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideX })],
  host: { style: 'display: contents' },
  exportAs: 'uiDrawerContainer',
})
export class UiDrawerContainer<T, U> extends BasePortalOutlet implements UiDrawerHost {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  protected readonly config = inject(UiDrawerOptions<T, U>)

  readonly portalOutlet = viewChild.required(CdkPortalOutlet)

  readonly okTriggered = output<void>()
  readonly cancelTriggered = output<void>()

  readonly titleId = signal<string | null>(null)
  readonly descriptionId = signal<string | null>(null)

  protected readonly state = signal<'open' | 'closed'>('open')
  protected readonly snapPoint = signal<UiDrawerSnapPoint | undefined>(this.config.snapPoint)

  protected readonly placement = computed(() => this.config.placement ?? 'bottom')
  protected readonly dismissible = computed(() => this.config.dismissible ?? true)
  protected readonly duration = computed(() => this.config.duration ?? DRAWER_DURATION)
  protected readonly isStringContent = computed(() => typeof this.config.content === 'string')
  protected readonly contentClasses = 'flex min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto p-4'

  protected isSvgString(icon: string): boolean {
    return /^\s*<svg/i.test(icon)
  }

  requestClose(): void {
    if (!this.dismissible()) {
      return
    }
    this.cancelTriggered.emit()
  }

  /** Plays the exit animation. The ref disposes the overlay once it finishes. */
  leave(): void {
    this.state.set('closed')
  }

  getNativeElement(): HTMLElement {
    return this.host.nativeElement
  }

  attachComponentPortal<C>(portal: ComponentPortal<C>): ComponentRef<C> {
    if (this.portalOutlet().hasAttached()) {
      throw new Error('Attempting to attach drawer content after content is already attached')
    }
    return this.portalOutlet().attachComponentPortal(portal)
  }

  attachTemplatePortal<C>(portal: TemplatePortal<C>): EmbeddedViewRef<C> {
    if (this.portalOutlet().hasAttached()) {
      throw new Error('Attempting to attach drawer content after content is already attached')
    }
    return this.portalOutlet().attachTemplatePortal(portal)
  }
}
