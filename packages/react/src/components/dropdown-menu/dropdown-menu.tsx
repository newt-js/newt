import type { ReactNode }                     from 'react'
// --------------------------------------------------------
import { DropdownMenu as ShadcnDropdownMenu } from '../../shadcn/dropdown-menu'
import { DropdownMenuCheckboxItem }           from '../../shadcn/dropdown-menu'
import { DropdownMenuContent }                from '../../shadcn/dropdown-menu'
import { DropdownMenuItem }                   from '../../shadcn/dropdown-menu'
import { DropdownMenuSeparator }              from '../../shadcn/dropdown-menu'
import { DropdownMenuTrigger }                from '../../shadcn/dropdown-menu'
import type { MenuAction }                    from '../menu/menu-item'
import type { Option }                        from '../select/select'

type DropdownMenuProps = {
  /** What opens it: one `Button`, that says the option chosen. */
  trigger: ReactNode
  /** The menu's accessible name. */
  label: string
  options: Option[]
  value: string | null
  onChange: (value: string) => void
  /** Under the options, past a line: what else can be done, as creating another. */
  actions?: MenuAction[]
  align?: 'start' | 'end'
}

/** Its mark at the right, as a select's: the names line up at the left. */
const OPTION = 'pr-8 pl-2 [&>span:first-child]:right-2 [&>span:first-child]:left-auto'

/**
 * One of a few options, chosen from a button, with actions under them: the workspace open, the others, and a new one.
 * For actions alone, `Menu`; for a value of a form, `Select`.
 */
export function DropdownMenu({ trigger, label, options, value, onChange, actions = [], align = 'start' }: DropdownMenuProps) {
  return (
    <ShadcnDropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align={align} aria-label={label}>
        {options.map(option => (
          <DropdownMenuCheckboxItem
            key={option.value}
            className={OPTION}
            checked={option.value === value}
            disabled={option.disabled}
            onSelect={() => onChange(option.value)}
          >
            {option.label}
          </DropdownMenuCheckboxItem>
        ))}
        {actions.length > 0 && <DropdownMenuSeparator />}
        {actions.map(({ label, icon: Icon, tone, disabled, onSelect }) => (
          <DropdownMenuItem key={label} variant={tone ?? 'default'} disabled={disabled} onSelect={onSelect}>
            {Icon && <Icon aria-hidden />}
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </ShadcnDropdownMenu>
  )
}
