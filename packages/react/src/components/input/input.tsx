import type { ReactNode }       from 'react'
// --------------------------------------------------------
import { Input as ShadcnInput } from '../../shadcn/input'
import { InputGroup }           from '../../shadcn/input-group'
import { InputGroupAddon }      from '../../shadcn/input-group'
import { InputGroupInput }      from '../../shadcn/input-group'
import { useControlProps }      from '../field/field-control'

type InputProps = {
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'email' | 'password' | 'search' | 'number' | 'url' | 'tel'
  placeholder?: string | undefined
  disabled?: boolean
  /** Marks the value as wrong. Inside a `Field`, its `error` does it. */
  invalid?: boolean
  name?: string
  autoComplete?: string | undefined
  /** Takes the focus when it appears, as the one field of a form. */
  autoFocus?: boolean
  /** An icon before the text, such as a lens for a search. */
  icon?: ReactNode
  /** The accessible name, for an input outside a `Field`. */
  label?: string
}

/** One line of text. */
export function Input({ value, onChange, type = 'text', placeholder, disabled, invalid, name, autoComplete, autoFocus, icon, label }: InputProps) {
  const control = useControlProps(invalid, label)
  const props = { ...control, type, value, placeholder, disabled, name, autoComplete, autoFocus, onChange: (event: { target: { value: string } }) => onChange(event.target.value) }
  if (icon === undefined) return <ShadcnInput {...props} />
  // shadcn's group is a step taller than its input: as tall as it, it lines up with the buttons beside it.
  return (
    <InputGroup className="h-8">
      <InputGroupAddon>{icon}</InputGroupAddon>
      <InputGroupInput {...props} />
    </InputGroup>
  )
}
