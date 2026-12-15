import type { OverlayRef }    from '@angular/cdk/overlay'
import { isPlatformBrowser }  from '@angular/common'
import { EventEmitter }       from '@angular/core'
import { signal }             from '@angular/core'
import { outputToObservable } from '@angular/core/rxjs-interop'
import type { Observable }    from 'rxjs'
import { filter }             from 'rxjs'
import { takeUntil }          from 'rxjs'
// --------------------------------------------------------
import { isTopmostOverlay }   from './overlay-stack'
import { popOverlay }         from './overlay-stack'
import { pushOverlay }        from './overlay-stack'

// `Esc` is what old IE and Edge send.
const ESCAPE_KEYS = ['Escape', 'Esc'] as const

export const enum UiOverlayTrigger {
  CANCEL = 'cancel',
  OK = 'ok',
}

/** The OK or cancel callback. Returning `false` keeps the overlay open, so a form that fails validation stays up. */
export type UiOverlayCallback<T> = ((instance: T) => false | void | object) | EventEmitter<T> | undefined

/** The subset of an overlay's options this base class reads. */
export interface UiOverlayRefOptions<T> {
  duration?: number
  onOk?: UiOverlayCallback<T>
  onCancel?: UiOverlayCallback<T>
}

/**
 * The lifecycle every service-opened overlay shares: dialog, sheet, alert-dialog and drawer.
 * A subclass calls {@link attach} at the end of its constructor, once its own fields are set.
 */
export abstract class UiOverlayRefBase<T = unknown, R = unknown> {
  /** Element focused before the overlay opened, used to restore focus on close. */
  private readonly previouslyFocusedElement: HTMLElement | null

  private disposeTimer: ReturnType<typeof setTimeout> | null = null
  private disposed = false

  private readonly _isClosing = signal(false)
  private readonly _result = signal<R | undefined>(undefined)
  private readonly _componentInstance = signal<T | null>(null)

  /** True from the moment {@link close} is called until the overlay is disposed. */
  readonly isClosing = this._isClosing.asReadonly()
  readonly result = this._result.asReadonly()
  /** Null when the content is a template or a string. */
  readonly componentInstance = this._componentInstance.asReadonly()

  protected constructor(
    protected readonly overlayRef: OverlayRef | null,
    private readonly overlayOptions: UiOverlayRefOptions<T>,
    private readonly platformId: object,
  ) {
    this.previouslyFocusedElement = isPlatformBrowser(platformId)
      ? (document.activeElement as HTMLElement | null)
      : null
  }

  /** How long the leave animation runs when `duration` is not given. */
  protected abstract get defaultDuration(): number

  /** Marks the container as leaving, so the CSS transition can run before dispose. */
  protected abstract playLeaveAnimation(): void

  protected closesOnOutsidePointer(): boolean {
    return true
  }

  /** Whether Escape should dismiss it, on top of being the topmost overlay. */
  protected closesOnEscape(): boolean {
    return true
  }

  /** Whether what a footer callback returns becomes `result`. Alert-dialog, a plain yes or no, keeps it undefined. */
  protected forwardsCallbackResult(): boolean {
    return true
  }

  /** What the footer callbacks receive: the content component, so a form can be read before it closes. */
  protected callbackArgument(): T {
    return this._componentInstance() as T
  }

  // Called by the subclass, not this constructor: the outputs come from the container, held in a subclass field
  // that is not set yet while the base constructor runs.
  protected attach(outputs: { ok: Observable<unknown>, cancel: Observable<unknown> } | null): void {
    if (!this.overlayRef || !outputs) {
      return
    }

    pushOverlay(this)

    const detached$ = this.overlayRef.detachments()

    // Torn down from outside (parent destroyed, app shutdown): the stack and focus still need cleaning up.
    detached$.subscribe(() => this.dispose())

    outputs.cancel.pipe(takeUntil(detached$)).subscribe(() => this.trigger(UiOverlayTrigger.CANCEL))
    outputs.ok.pipe(takeUntil(detached$)).subscribe(() => this.trigger(UiOverlayTrigger.OK))

    if (this.closesOnOutsidePointer()) {
      this.overlayRef
        .outsidePointerEvents()
        .pipe(takeUntil(detached$))
        .subscribe(() => this.close())
    }

    this.overlayRef
      .keydownEvents()
      .pipe(
        filter(event => ESCAPE_KEYS.includes(event.key as (typeof ESCAPE_KEYS)[number])),
        takeUntil(detached$),
      )
      .subscribe(event => {
        if (isTopmostOverlay(this) && this.closesOnEscape()) {
          event.preventDefault()
          this.close()
        }
      })
  }

  protected static outputsOf(container: {
    okTriggered: Parameters<typeof outputToObservable>[0]
    cancelTriggered: Parameters<typeof outputToObservable>[0]
  }): { ok: Observable<unknown>, cancel: Observable<unknown> } {
    return {
      ok: outputToObservable(container.okTriggered),
      cancel: outputToObservable(container.cancelTriggered),
    }
  }

  setComponentInstance(instance: T | null): void {
    this._componentInstance.set(instance)
  }

  close(result?: R): void {
    if (this._isClosing()) {
      return
    }

    this._isClosing.set(true)
    this._result.set(result)

    if (isPlatformBrowser(this.platformId)) {
      this.playLeaveAnimation()
    }

    this.disposeTimer = setTimeout(() => this.dispose(), this.overlayOptions.duration ?? this.defaultDuration)
  }

  private dispose(): void {
    if (this.disposed) {
      return
    }
    this.disposed = true

    if (this.disposeTimer !== null) {
      clearTimeout(this.disposeTimer)
      this.disposeTimer = null
    }

    if (this.overlayRef) {
      if (this.overlayRef.hasAttached()) {
        this.overlayRef.detachBackdrop()
      }
      this.overlayRef.dispose()
    }

    popOverlay(this)

    if (isPlatformBrowser(this.platformId) && this.previouslyFocusedElement?.isConnected) {
      this.previouslyFocusedElement.focus()
    }
  }

  private trigger(action: UiOverlayTrigger): void {
    const callback = action === UiOverlayTrigger.OK ? this.overlayOptions.onOk : this.overlayOptions.onCancel

    if (callback instanceof EventEmitter) {
      callback.emit(this.callbackArgument())
      return
    }

    if (typeof callback === 'function') {
      const result = callback(this.callbackArgument()) as R | false
      if (result !== false) {
        this.close(this.forwardsCallbackResult() ? (result as R) : undefined)
      }
      return
    }

    this.close()
  }
}
