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
import { UiDialogDescription }     from './dialog'
import { UiDialogFooter }          from './dialog'
import { UiDialogHeader }          from './dialog'
import { UiDialogTitle }           from './dialog'
import { UiDialogHost }            from './dialog-host'
import { DIALOG_DURATION }         from './dialog-panel'
import { UiDialogPanel }           from './dialog-panel'
import type { UiDialogRef }        from './dialog-ref'

export type OnClickCallback<T> = (instance: T) => false | void | object

export class UiDialogOptions<T, U> {
  cancelIcon?: string
  cancelText?: string | null
  closable?: boolean
  content?: string | TemplateRef<T> | Type<T>
  customClasses?: ClassValue
  data?: U
  description?: string
  /** Animation duration (ms) used when opening and closing. Defaults to 100 (matches CSS transition). */
  duration?: number
  hideFooter?: boolean
  /** Keeps the title and description for screen readers but out of the layout, for content with its own header. */
  hideHeader?: boolean
  closeOnOutsideClick?: boolean
  okDestructive?: boolean
  okDisabled?: boolean
  okIcon?: string
  okText?: string | null
  onCancel?: EventEmitter<T> | OnClickCallback<T> = noopFn
  onOk?: EventEmitter<T> | OnClickCallback<T> = noopFn
  title?: string | TemplateRef<void>
  viewContainerRef?: ViewContainerRef
  width?: string
}

/**
 * What `UiDialogService.create()` attaches to the overlay: the shared `ui-dialog-panel`
 * with a header, the projected content and a footer built from the options.
 *
 * @internal Open dialogs through the service; compose `ui-dialog` for the declarative form.
 */
@Component({
  selector: 'ui-dialog-container',
  imports: [
    PortalModule,
    NgIcon,
    UiButton,
    UiDialogPanel,
    UiDialogHeader,
    UiDialogTitle,
    UiDialogDescription,
    UiDialogFooter,
  ],
  template: `
    <ui-dialog-panel
      [closable]="config.closable ?? true"
      [width]="config.width"
      [duration]="duration()"
      [state]="state()"
      [ariaLabelledBy]="titleId()"
      [ariaDescribedBy]="descriptionId()"
      [class]="config.customClasses"
      (closeRequested)="cancelTriggered.emit()"
    >
      @if (config.title || config.description) {
        <ui-dialog-header [class]="config.hideHeader ? 'sr-only' : ''">
          @if (config.title) {
            <ui-dialog-title data-testid="ui-title" [title]="config.title" />
          }
          @if (config.description) {
            <ui-dialog-description data-testid="ui-description" [description]="config.description" />
          }
        </ui-dialog-header>
      }

      <!-- display: contents makes the content a direct item of the panel grid, as it is in the
           declarative form: the panel gap spaces it, and an empty main adds no gap of its own. -->
      <main class="contents">
        <ng-template cdkPortalOutlet />

        @if (isStringContent()) {
          <!-- Angular sanitizes [innerHTML]: scripts and event handlers are stripped. -->
          <div data-testid="ui-content" [innerHTML]="config.content"></div>
        }
      </main>

      @if (!config.hideFooter) {
        <ui-dialog-footer>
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
        </ui-dialog-footer>
      }
    </ui-dialog-panel>
  `,
  // A component passed as content renders its own children inside its host, one level below the
  // panel grid. Giving that host the panel's grid and gap lays those children out as the
  // declarative form does. :where() in the components layer keeps it a default: any display or
  // gap utility on the host still wins.
  styles: `
    @layer components {
      :where(ui-dialog-container [data-slot='dialog-body']) {
        display: grid;
        gap: calc(var(--spacing, 0.25rem) * 4);
      }
    }
  `,
  // forwardRef: the decorator runs before the class binding exists, so a bare reference throws
  // "Cannot access before initialization" outside the AOT compiler.
  providers: [{ provide: UiDialogHost, useExisting: forwardRef(() => UiDialogContainer) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { style: 'display: contents' },
  exportAs: 'uiDialogContainer',
})
export class UiDialogContainer<T, U> extends BasePortalOutlet implements UiDialogHost {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  protected readonly config = inject(UiDialogOptions<T, U>)

  /** Element injector of the container, the parent of the injector handed to the projected content. */
  readonly injector = inject(Injector)

  readonly portalOutlet = viewChild.required(CdkPortalOutlet)

  readonly okTriggered = output<void>()
  readonly cancelTriggered = output<void>()

  readonly titleId = signal<string | null>(null)
  readonly descriptionId = signal<string | null>(null)

  protected readonly state = signal<'open' | 'closed'>('open')
  protected readonly duration = computed(() => this.config.duration ?? DIALOG_DURATION)
  protected readonly isStringContent = computed(() => typeof this.config.content === 'string')

  dialogRef?: UiDialogRef<T>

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
    const componentRef = this.portalOutlet().attachComponentPortal(portal)
    const contentHost = componentRef.location.nativeElement as HTMLElement
    if (!contentHost.hasAttribute('data-slot')) {
      contentHost.setAttribute('data-slot', 'dialog-body')
    }

    return componentRef
  }

  attachTemplatePortal<C>(portal: TemplatePortal<C>): EmbeddedViewRef<C> {
    if (this.portalOutlet().hasAttached()) {
      throw new Error('Attempting to attach modal content after content is already attached')
    }
    return this.portalOutlet().attachTemplatePortal(portal)
  }
}
