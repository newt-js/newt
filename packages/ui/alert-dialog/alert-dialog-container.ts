import { NgTemplateOutlet }         from '@angular/common'
import { ChangeDetectionStrategy }  from '@angular/core'
import { Component }                from '@angular/core'
import { ElementRef }               from '@angular/core'
import type { EventEmitter }        from '@angular/core'
import type { TemplateRef }         from '@angular/core'
import type { ViewContainerRef }    from '@angular/core'
import { ViewEncapsulation }        from '@angular/core'
import { computed }                 from '@angular/core'
import { forwardRef }               from '@angular/core'
import { inject }                   from '@angular/core'
import { output }                   from '@angular/core'
import { signal }                   from '@angular/core'
import { UiButton }                 from '@newt-js/ui/button'
import { noopFn }                   from '@newt-js/ui/core'
import type { ClassValue }          from 'clsx'
// --------------------------------------------------------
import { UiAlertDialogDescription } from './alert-dialog'
import { UiAlertDialogFooter }      from './alert-dialog'
import { UiAlertDialogHeader }      from './alert-dialog'
import { UiAlertDialogMedia }       from './alert-dialog'
import { UiAlertDialogTitle }       from './alert-dialog'
import { UiAlertDialogHost }        from './alert-dialog-host'
import { ALERT_DIALOG_DURATION }    from './alert-dialog-panel'
import { UiAlertDialogPanel }       from './alert-dialog-panel'
import type { UiAlertDialogRef }    from './alert-dialog-ref'
import type { UiAlertDialogSize }   from './alert-dialog.variants'

export type OnClickCallback<T> = (instance: T) => false | void | object

export class UiAlertDialogOptions<T> {
  cancelText?: string | null
  closable?: boolean
  customClasses?: ClassValue
  /** Passed to `onOk` and `onCancel`, e.g. the id of the record being confirmed. */
  data?: T
  /** Description text. Inline markup (a link, emphasis) is rendered; scripts and handlers are stripped. */
  description?: string
  /** Animation duration (ms) used when opening and closing. Defaults to 100 (matches CSS transition). */
  duration?: number
  closeOnOutsideClick?: boolean
  /** Media above the title, such as an icon. On `default` size the header puts it beside the title from `sm` up. */
  media?: TemplateRef<void>
  /** Extra classes applied to the media slot wrapper (e.g. tinted backgrounds for destructive). */
  mediaClass?: ClassValue
  okDestructive?: boolean
  okDisabled?: boolean
  okText?: string | null
  onCancel?: EventEmitter<T> | OnClickCallback<T> = noopFn
  onOk?: EventEmitter<T> | OnClickCallback<T> = noopFn
  /** Visual size of the dialog. `default` is wider on sm+; `sm` keeps the compact width. */
  size?: UiAlertDialogSize
  title?: string | TemplateRef<void>
  viewContainerRef?: ViewContainerRef
  width?: string
}

/**
 * What `UiAlertDialogService.create()` attaches to the overlay: the alert dialog panel with a header
 * and a footer built from the options.
 *
 * @internal Open alert dialogs through the service; compose `ui-alert-dialog` for the declarative form.
 */
@Component({
  selector: 'ui-alert-dialog-container',
  imports: [
    NgTemplateOutlet,
    UiButton,
    UiAlertDialogPanel,
    UiAlertDialogHeader,
    UiAlertDialogMedia,
    UiAlertDialogTitle,
    UiAlertDialogDescription,
    UiAlertDialogFooter,
  ],
  template: `
    <ui-alert-dialog-panel
      [size]="config.size ?? 'default'"
      [width]="config.width"
      [duration]="duration()"
      [state]="state()"
      [ariaLabelledBy]="titleId()"
      [ariaDescribedBy]="descriptionId()"
      [class]="config.customClasses"
    >
      @if (config.media || config.title || config.description) {
        <ui-alert-dialog-header>
          @if (config.media) {
            <ui-alert-dialog-media [class]="config.mediaClass">
              <ng-container [ngTemplateOutlet]="config.media" />
            </ui-alert-dialog-media>
          }

          @if (config.title) {
            <ui-alert-dialog-title data-testid="ui-alert-title" [title]="config.title" />
          }

          @if (config.description) {
            <!-- Angular sanitizes [innerHTML]: inline markup stays, scripts and handlers are stripped. -->
            <ui-alert-dialog-description data-testid="ui-alert-description">
              <span [innerHTML]="config.description"></span>
            </ui-alert-dialog-description>
          }
        </ui-alert-dialog-header>
      }

      <ui-alert-dialog-footer>
        @if (config.cancelText !== null) {
          <button
            type="button"
            data-testid="ui-alert-cancel-button"
            ui-button
            variant="outline"
            (click)="cancelTriggered.emit()"
          >
            {{ config.cancelText || 'Cancel' }}
          </button>
        }
        @if (config.okText !== null) {
          <button
            type="button"
            data-testid="ui-alert-ok-button"
            ui-button
            [variant]="config.okDestructive ? 'destructive' : 'default'"
            [disabled]="config.okDisabled"
            (click)="okTriggered.emit()"
          >
            {{ config.okText || 'Continue' }}
          </button>
        }
      </ui-alert-dialog-footer>
    </ui-alert-dialog-panel>
  `,
  // forwardRef: the decorator runs before the class binding exists, so a bare reference throws
  // "Cannot access before initialization" outside the AOT compiler.
  providers: [{ provide: UiAlertDialogHost, useExisting: forwardRef(() => UiAlertDialogContainer) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { style: 'display: contents' },
  exportAs: 'uiAlertDialogContainer',
})
export class UiAlertDialogContainer<T> implements UiAlertDialogHost {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  protected readonly config = inject(UiAlertDialogOptions<T>)

  readonly okTriggered = output<void>()
  readonly cancelTriggered = output<void>()

  readonly titleId = signal<string | null>(null)
  readonly descriptionId = signal<string | null>(null)

  protected readonly state = signal<'open' | 'closed'>('open')
  protected readonly duration = computed(() => this.config.duration ?? ALERT_DIALOG_DURATION)

  alertDialogRef?: UiAlertDialogRef<T>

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
}
