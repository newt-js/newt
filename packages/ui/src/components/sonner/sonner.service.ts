import { Injectable }         from '@angular/core'
import type { Type }          from '@angular/core'
import type { ExternalToast } from 'ngx-sonner'
import type { PromiseData }   from 'ngx-sonner'
import type { PromiseT }      from 'ngx-sonner'
import { toast }              from 'ngx-sonner'

/** Shows toasts in `ui-sonner` without importing `ngx-sonner` where they are raised. */
@Injectable({ providedIn: 'root' })
export class UiSonnerService {
  /** Shows a default toast and returns its id. */

  show(message: string | Type<unknown>, options?: ExternalToast): string | number {
    return toast(message, options)
  }

  success(message: string | Type<unknown>, options?: ExternalToast): string | number {
    return toast.success(message, options)
  }

  error(message: string | Type<unknown>, options?: ExternalToast): string | number {
    return toast.error(message, options)
  }

  warning(message: string | Type<unknown>, options?: ExternalToast): string | number {
    return toast.warning(message, options)
  }

  info(message: string | Type<unknown>, options?: ExternalToast): string | number {
    return toast.info(message, options)
  }

  /** A toast with a spinner. */
  loading(message: string | Type<unknown>, options?: ExternalToast): string | number {
    return toast.loading(message, options)
  }

  message(message: string | Type<unknown>, options?: ExternalToast): string | number {
    return toast.message(message, options)
  }

  /** A toast that goes from `loading` to `success` or `error` as the promise settles. */
  promise<T>(promise: PromiseT<T>, options?: PromiseData<T>): string | number | undefined {
    return toast.promise(promise, options)
  }

  /** Dismisses a toast by id, or every toast without one. */
  dismiss(id?: string | number): void {
    toast.dismiss(id)
  }

  /** A toast that renders the given component. */

  custom<T>(component: Type<T>, options?: ExternalToast): string | number {
    return toast.custom(component, options)
  }
}
