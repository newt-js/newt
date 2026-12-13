/** @jsxImportSource @newt-js/html */
import type { Child }       from '@newt-js/html'
// --------------------------------------------------------
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

export type ButtonProps = Passthrough & {
  /** `primary` for what the screen is for, once; `outline` or `ghost` for the rest; `destructive` for what is lost. */
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'link'
  size?: 'sm' | 'md' | 'lg'
  /** `submit` sends its form; a button does nothing else on its own. */
  type?: 'button' | 'submit'
  disabled?: boolean
  /** What a screen reader says, when what it shows is not a word. */
  label?: string
  children?: Child
}

/** A button: what it does is a Datastar attribute, `on('click', post(archiveContact, …))`. */
export function Button({ variant = 'primary', size = 'md', type = 'button', disabled, label, children, ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      class="btn"
      data-variant={variant === 'primary' ? undefined : variant}
      data-size={size === 'md' ? undefined : size}
      disabled={disabled}
      aria-label={label}
      {...passthroughOf(rest)}
    >
      {children}
    </button>
  )
}
