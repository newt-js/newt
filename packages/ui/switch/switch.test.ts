import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { inject }                  from '@angular/core'
import { inputBinding }            from '@angular/core'
import { outputBinding }           from '@angular/core'
import { signal }                  from '@angular/core'
import { FormBuilder }             from '@angular/forms'
import type { FormGroup }          from '@angular/forms'
import { ReactiveFormsModule }     from '@angular/forms'
import type { RenderResult }       from '@testing-library/angular'
import { render }                  from '@testing-library/angular'
import { screen }                  from '@testing-library/angular'
import { default as userEvent }    from '@testing-library/user-event'
// --------------------------------------------------------
import { UiSwitch }                from './switch'
import { switchVariants }          from './switch.variants'

@Component({
  imports: [UiSwitch],
  template: `
    <ui-switch [checked]="true">Default Switch</ui-switch>

    <ui-switch [checked]="true" size="default">Default Size</ui-switch>
    <ui-switch [checked]="true" size="sm">Small Size</ui-switch>

    <ui-switch [checked]="true" disabled="true">Disabled Switch</ui-switch>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestVariantsComponent {}

@Component({
  imports: [UiSwitch],
  template: `
    <ui-switch [(checked)]="checked">Toggle</ui-switch>
    <p>Status: {{ checked ? 'on' : 'off' }}</p>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestNgModelComponent {
  checked = true
}

@Component({
  imports: [UiSwitch, ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <ui-switch formControlName="switch1">Notifications</ui-switch>
      <ui-switch formControlName="switch2">Dark Mode</ui-switch>
      <ui-switch formControlName="switch3">Auto Save</ui-switch>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestReactiveFormsComponent {
  private fb = inject(FormBuilder)
  form: FormGroup

  constructor() {
    this.form = this.fb.group({
      switch1: [false],
      switch2: [true],
      switch3: [{ value: true, disabled: true }],
    })
  }
}

describe('UiSwitch', () => {
  describe('Basic Rendering', () => {
    it('renders switch with correct role and attributes', async () => {
      const checked = signal(true)
      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toBeInTheDocument()
      expect(switchButton).toHaveAttribute('type', 'button')
      expect(switchButton).toHaveAttribute('aria-checked', 'true')
      expect(switchButton).toHaveAttribute('data-state', 'checked')
    })

    it('renders switch with label content', async () => {
      await render(TestVariantsComponent)

      const labels = document.querySelectorAll('label')
      expect(labels.length).toBeGreaterThan(0)
      expect(labels[0]).toHaveTextContent('Default Switch')
    })

    it('applies custom classes via class input', async () => {
      const checked = signal(true)
      const customClass = signal('custom-class another-class')

      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked), inputBinding('class', customClass)],
      })

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toHaveClass('custom-class')
      expect(switchButton).toHaveClass('another-class')
    })
  })

  describe('State Management', () => {
    it('displays checked state when checked is true', async () => {
      const checked = signal(true)
      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toHaveAttribute('aria-checked', 'true')
      expect(switchButton).toHaveAttribute('data-state', 'checked')
    })

    it('displays unchecked state when checked is false', async () => {
      const checked = signal(false)
      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toHaveAttribute('aria-checked', 'false')
      expect(switchButton).toHaveAttribute('data-state', 'unchecked')
    })

    it('toggles state when clicked', async () => {
      const checked = signal(true)
      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toHaveAttribute('aria-checked', 'true')

      await userEvent.click(switchButton)
      expect(switchButton).toHaveAttribute('aria-checked', 'false')

      await userEvent.click(switchButton)
      expect(switchButton).toHaveAttribute('aria-checked', 'true')
    })

    it('does not toggle when disabled', async () => {
      const checked = signal(true)
      const disabled = signal(true)
      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked), inputBinding('disabled', disabled)],
      })

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toHaveAttribute('aria-checked', 'true')
      expect(switchButton).toBeDisabled()

      await userEvent.click(switchButton)
      expect(switchButton).toHaveAttribute('aria-checked', 'true')
    })
  })

  describe('Size Variants', () => {
    it('applies default size classes', async () => {
      const checked = signal(true)
      const size = signal<'default' | 'sm'>('default')

      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked), inputBinding('size', size)],
      })

      const switchButton = screen.getByRole('switch')
      const expectedClasses = switchVariants({ size: 'default' }).split(' ')

      expectedClasses.forEach(cls => {
        expect(switchButton).toHaveClass(cls)
      })
      expect(switchButton).toHaveClass('h-[18.4px]')
      expect(switchButton).toHaveClass('w-[32px]')
    })

    it('applies small size classes', async () => {
      const checked = signal(true)
      const size = signal<'default' | 'sm'>('sm')

      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked), inputBinding('size', size)],
      })

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toHaveClass('h-[14px]')
      expect(switchButton).toHaveClass('w-[24px]')
    })

    it('applies correct size attributes to thumb element', async () => {
      const checked = signal(true)
      const size = signal<'default' | 'sm'>('sm')

      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked), inputBinding('size', size)],
      })

      const switchButton = screen.getByRole('switch')
      const thumb = switchButton.querySelector('span')
      expect(thumb).toHaveAttribute('data-size', 'sm')
      expect(thumb).toHaveClass('data-[size=sm]:size-3')
    })
  })

  describe('Disabled State', () => {
    it('applies disabled attribute when disabled is true', async () => {
      const checked = signal(true)
      const disabled = signal(true)

      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked), inputBinding('disabled', disabled)],
      })

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toBeDisabled()
      expect(switchButton).toHaveClass('disabled:cursor-not-allowed')
      expect(switchButton).toHaveClass('disabled:opacity-50')
    })

    it('applies disabled state via setDisabledState', async () => {
      const checked = signal(true)
      const r = await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const component = r.fixture.componentInstance
      component.setDisabledState(true)
      r.fixture.detectChanges()

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toBeDisabled()
    })

    it('prevents toggle when disabled via setDisabledState', async () => {
      const checked = signal(true)
      const r = await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const component = r.fixture.componentInstance
      component.setDisabledState(true)
      r.fixture.detectChanges()

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toHaveAttribute('aria-checked', 'true')

      await userEvent.click(switchButton)
      expect(switchButton).toHaveAttribute('aria-checked', 'true')
    })
  })

  describe('Label Association', () => {
    it('associates label with switch via id', async () => {
      const checked = signal(true)
      const id = signal('custom-id')

      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked), inputBinding('inputId', id)],
      })

      const switchButton = screen.getByRole('switch')
      const label = document.querySelector('label')

      expect(switchButton.id).toBe('custom-id')
      expect(label).toHaveAttribute('for', 'custom-id')
    })

    it('generates unique id when inputId is not provided', async () => {
      const checked = signal(true)
      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const switchButton = screen.getByRole('switch')
      const label = document.querySelector('label')

      expect(switchButton.id).toBeTruthy()
      expect(label).toHaveAttribute('for', switchButton.id)
    })

    it('renders label with fallback content when no content is provided via ng-content', async () => {
      const checked = signal(true)
      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const label = document.querySelector('label')

      expect(label).toBeInTheDocument()
      expect(label?.textContent).toBe('toggle switch')
    })
  })

  describe('ControlValueAccessor', () => {
    it('implements writeValue to update checked state', async () => {
      const checked = signal(false)
      const r = await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const component = r.fixture.componentInstance
      component.writeValue(true)
      r.fixture.detectChanges()

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toHaveAttribute('aria-checked', 'true')
      expect(switchButton).toHaveAttribute('data-state', 'checked')
    })

    it('calls onChange callback when switch is toggled', async () => {
      const checked = signal(true)
      const r = await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const component = r.fixture.componentInstance
      const onChangeMock = jest.fn()
      component.registerOnChange(onChangeMock)

      const switchButton = screen.getByRole('switch')
      await userEvent.click(switchButton)

      expect(onChangeMock).toHaveBeenCalledWith(false)
    })

    it('calls onTouched when the switch loses focus, not when it is clicked', async () => {
      const checked = signal(true)
      const r = await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const component = r.fixture.componentInstance
      const onTouchedMock = jest.fn()
      component.registerOnTouched(onTouchedMock)

      const switchButton = screen.getByRole('switch')
      await userEvent.click(switchButton)
      expect(onTouchedMock).not.toHaveBeenCalled()

      await userEvent.tab()
      expect(onTouchedMock).toHaveBeenCalledTimes(1)
    })

    it('emits nothing on a form write, and checkedChange once on a click', async () => {
      const onCheckedChange = jest.fn()
      const r = await render(UiSwitch, { bindings: [outputBinding('checkedChange', onCheckedChange)] })

      r.fixture.componentInstance.writeValue(true)
      r.fixture.detectChanges()
      expect(onCheckedChange).not.toHaveBeenCalled()

      await userEvent.click(screen.getByRole('switch'))
      expect(onCheckedChange.mock.calls).toEqual([[false]])
    })
  })

  describe('Template-Driven Forms (ngModel)', () => {
    it('binds checked state with ngModel', async () => {
      await render(TestNgModelComponent)

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toHaveAttribute('aria-checked', 'true')
      expect(screen.getByText('Status: on')).toBeInTheDocument()
    })

    it('updates model when switch is toggled', async () => {
      await render(TestNgModelComponent)

      const switchButton = screen.getByRole('switch')
      await userEvent.click(switchButton)

      expect(switchButton).toHaveAttribute('aria-checked', 'false')
      expect(screen.getByText('Status: off')).toBeInTheDocument()
    })

    it('updates switch when model is changed programmatically', async () => {
      const r = await render(TestNgModelComponent)
      const component = r.fixture.componentInstance

      component.checked = false
      r.fixture.detectChanges()

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toHaveAttribute('aria-checked', 'false')
    })
  })

  describe('Reactive Forms', () => {
    let r: RenderResult<TestReactiveFormsComponent>

    beforeEach(async () => {
      r = await render(TestReactiveFormsComponent)
    })

    it('initializes form controls with correct values', () => {
      const [switch1, switch2, switch3] = screen.getAllByRole('switch')

      expect(switch1).toHaveAttribute('aria-checked', 'false')
      expect(switch2).toHaveAttribute('aria-checked', 'true')
      expect(switch3).toHaveAttribute('aria-checked', 'true')
      expect(switch3).toBeDisabled()
    })

    it('updates form control when switch is toggled', async () => {
      const [switch1, switch2] = screen.getAllByRole('switch')
      const component = r.fixture.componentInstance

      await userEvent.click(switch1)
      expect(switch1).toHaveAttribute('aria-checked', 'true')
      expect(component.form.get('switch1')?.value).toBe(true)

      await userEvent.click(switch2)
      expect(switch2).toHaveAttribute('aria-checked', 'false')
      expect(component.form.get('switch2')?.value).toBe(false)
    })

    it('updates switch when form control value changes programmatically', () => {
      const [switch1, switch2] = screen.getAllByRole('switch')
      const component = r.fixture.componentInstance

      component.form.get('switch1')?.setValue(true)
      component.form.get('switch2')?.setValue(false)
      r.fixture.detectChanges()

      expect(switch1).toHaveAttribute('aria-checked', 'true')
      expect(switch2).toHaveAttribute('aria-checked', 'false')
    })

    it('prevents changes to disabled form control', async () => {
      const switch3 = screen.getAllByRole('switch')[2]

      await userEvent.click(switch3)
      expect(switch3).toHaveAttribute('aria-checked', 'true')
      expect(switch3).toBeDisabled()
    })

    it('enables and disables form control', () => {
      const switch3 = screen.getAllByRole('switch')[2]
      const component = r.fixture.componentInstance
      const control = component.form.get('switch3')

      control?.enable()
      r.fixture.detectChanges()
      expect(switch3).not.toBeDisabled()

      control?.disable()
      r.fixture.detectChanges()
      expect(switch3).toBeDisabled()
    })

    it('toggles from disabled to enabled and back', async () => {
      const switch3 = screen.getAllByRole('switch')[2]
      const component = r.fixture.componentInstance
      const control = component.form.get('switch3')

      control?.enable()
      r.fixture.detectChanges()
      expect(switch3).not.toBeDisabled()

      await userEvent.click(switch3)
      expect(switch3).toHaveAttribute('aria-checked', 'false')

      control?.disable()
      r.fixture.detectChanges()
      expect(switch3).toBeDisabled()
    })
  })

  describe('Thumb Element', () => {
    it.each([
      ['sm', 'checked', 'ltr:data-[state=checked]:translate-x-[calc(100%-2px)]'],
      ['default', 'checked', 'ltr:data-[state=checked]:translate-x-[calc(100%-2px)]'],
      ['sm', 'checked', 'rtl:data-[state=checked]:-translate-x-[calc(100%-2px)]'],
      ['default', 'checked', 'rtl:data-[state=checked]:-translate-x-[calc(100%-2px)]'],
      ['sm', 'unchecked', 'data-[state=unchecked]:translate-x-0'],
      ['default', 'unchecked', 'data-[state=unchecked]:translate-x-0'],
    ])('applies correct transform class for size=%s and state=%s', async (sizeName, state, expectedClass) => {
      const checked = signal(state === 'checked')
      const size = signal<'default' | 'sm'>(sizeName as 'default' | 'sm')

      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked), inputBinding('size', size)],
      })

      const switchButton = screen.getByRole('switch')
      const thumb = switchButton.querySelector('span')

      expect(thumb).toBeInTheDocument()
      expect(thumb).toHaveAttribute('data-size', sizeName)
      expect(thumb).toHaveAttribute('data-state', state)
      expect(thumb).toHaveClass(expectedClass)
    })

    it('renders thumb element with base classes', async () => {
      const checked = signal(true)
      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const switchButton = screen.getByRole('switch')
      const thumb = switchButton.querySelector('span')

      expect(thumb).toBeInTheDocument()
      expect(thumb).toHaveClass('bg-background')
      expect(thumb).toHaveClass('pointer-events-none')
      expect(thumb).toHaveClass('block')
      expect(thumb).toHaveClass('rounded-full')
      expect(thumb).toHaveClass('ring-0')
      expect(thumb).toHaveClass('transition-transform')
      expect(thumb).toHaveClass('data-[size=default]:size-4')
    })
  })

  describe('Accessibility', () => {
    it('has proper ARIA attributes', async () => {
      const checked = signal(true)
      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const switchButton = screen.getByRole('switch')
      expect(switchButton).toHaveAttribute('role', 'switch')
      expect(switchButton).toHaveAttribute('aria-checked', 'true')
      expect(switchButton).toHaveAttribute('data-state', 'checked')
    })

    it('has accessible label', async () => {
      const checked = signal(true)
      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const label = document.querySelector('label')
      expect(label).toBeInTheDocument()
    })

    it('can be toggled with keyboard', async () => {
      const checked = signal(true)
      await render(UiSwitch, {
        bindings: [inputBinding('checked', checked)],
      })

      const switchButton = screen.getByRole('switch')
      switchButton.focus()
      expect(switchButton).toHaveFocus()

      await userEvent.keyboard('{Enter}')
      expect(switchButton).toHaveAttribute('aria-checked', 'false')

      await userEvent.keyboard(' ')
      expect(switchButton).toHaveAttribute('aria-checked', 'true')
    })
  })
})
