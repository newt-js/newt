/** @jsxImportSource @newt-js/html */
import type { Child }       from '@newt-js/html'
// --------------------------------------------------------
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

/** A dialog's signal, and the expressions that open and close it: one value, shared by the dialog and its buttons. */
export type DialogHandle = {
  /** Its signal, true while it is open: `creating` is `$creating`. */
  readonly signal: string
  /** What opens it, for a `data-on:click`: `on('click', creating.open)`. */
  readonly open: string
  /** What closes it. */
  readonly close: string
}

/** A signal's name, as Datastar writes one in camelCase: what goes after the `$`. */
const SIGNAL = /^[a-z][a-zA-Z0-9]*$/

/**
 * A dialog, by the signal that opens it: `const creating = dialog('creating')`, given to its `<Dialog of>` and to the
 * buttons that open it. The name is said once; a typo is a name that does not compile.
 */
export function dialog(signal: string): DialogHandle {
  if (!SIGNAL.test(signal)) {
    throw new Error(`A dialog opened by ${signal}: its signal is named in camelCase, as creating, without its $`)
  }
  return { signal, open: `$${signal} = true`, close: `$${signal} = false` }
}

export type DialogProps = Passthrough & {
  /** What opens it, as `dialog('creating')` gives it. */
  of: DialogHandle
  title: Child
  /** A line below its title. */
  description?: Child
  /** Its buttons, at its foot. */
  footer?: Child
  /** What a screen reader says of its button that closes it, in the page's language. */
  closeLabel: string
  children?: Child
}

/**
 * A modal dialog on the browser's own <dialog>: closed by Escape, by its button or by a click outside it, giving the
 * focus back to what opened it. Its signal opens and closes it, with no script of its own.
 */
export function Dialog({ of, title, description, footer, closeLabel, children, ...rest }: DialogProps) {
  const signal = `$${of.signal}`
  const titleId = `dialog-${of.signal}-title`
  const attributes = {
    // Closed until its signal says otherwise; a page that set it first keeps its value. In the value, not after a
    // colon, where HTML would lower a name in camelCase.
    'data-signals__ifmissing': { [of.signal]: false },
    // The signal drives it: true shows it as a modal, false closes it.
    'data-effect': `${signal} ? (el.open || el.showModal()) : (el.open && el.close())`,
    // However it was closed, by Escape too, the signal follows.
    'data-on:close': of.close,
    // A click on the backdrop is a click on the dialog itself, outside its box.
    'data-on:click': `evt.target === el && (${of.close})`,
  }
  return (
    <dialog class="dialog" aria-labelledby={titleId} {...attributes} {...passthroughOf(rest)}>
      <div>
        <header>
          <h2 id={titleId}>{title}</h2>
          {description !== undefined && <p>{description}</p>}
        </header>
        <section>{children}</section>
        {footer !== undefined && <footer>{footer}</footer>}
        <button type="button" aria-label={closeLabel} data-on:click={of.close}>×</button>
      </div>
    </dialog>
  )
}
