import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { inputBinding }            from '@angular/core'
import { outputBinding }           from '@angular/core'
import { reflectComponentType }    from '@angular/core'
import { signal }                  from '@angular/core'
import { TestBed }                 from '@angular/core/testing'
import { FormControl }             from '@angular/forms'
import { ReactiveFormsModule }     from '@angular/forms'
import { render }                  from '@testing-library/angular'
import { screen }                  from '@testing-library/angular'
import { default as userEvent }    from '@testing-library/user-event'
// --------------------------------------------------------
import { UiToggle }                from './toggle'
import { toggleVariants }          from './toggle.variants'

@Component({
  imports: [UiToggle, ReactiveFormsModule],
  template: `
    <ui-toggle ariaLabel="Bold" [formControl]="control">Bold</ui-toggle>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class ToggleFormHostComponent {
  control = new FormControl(false)
}

describe('UiToggle', () => {
  describe('Basic Rendering', () => {
    it('renders toggle with correct attributes in off state', async () => {
      const value = signal(false)
      await render(UiToggle, {
        bindings: [inputBinding('value', value), inputBinding('ariaLabel', signal('Bold'))],
      })

      const button = screen.getByRole('button')
      expect(button).toBeInTheDocument()
      expect(button).toHaveAttribute('type', 'button')
      expect(button).toHaveAttribute('aria-pressed', 'false')
      expect(button).toHaveAttribute('data-state', 'off')
      expect(button).toHaveAttribute('aria-label', 'Bold')
    })

    it('renders toggle in on state when value is true', async () => {
      const value = signal(true)
      await render(UiToggle, {
        bindings: [inputBinding('value', value), inputBinding('ariaLabel', signal('Bold'))],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveAttribute('aria-pressed', 'true')
      expect(button).toHaveAttribute('data-state', 'on')
    })
  })

  describe('State Management', () => {
    it('toggles from off to on when clicked', async () => {
      const value = signal(false)
      await render(UiToggle, {
        bindings: [inputBinding('value', value), inputBinding('ariaLabel', signal('Bold'))],
      })

      const button = screen.getByRole('button')
      await userEvent.click(button)

      expect(button).toHaveAttribute('data-state', 'on')
      expect(button).toHaveAttribute('aria-pressed', 'true')
    })

    it('toggles from on to off when clicked', async () => {
      const value = signal(true)
      await render(UiToggle, {
        bindings: [inputBinding('value', value), inputBinding('ariaLabel', signal('Bold'))],
      })

      const button = screen.getByRole('button')
      await userEvent.click(button)

      expect(button).toHaveAttribute('data-state', 'off')
      expect(button).toHaveAttribute('aria-pressed', 'false')
    })
  })

  describe('Type Variants', () => {
    it('applies default type variant classes', async () => {
      const value = signal(false)
      await render(UiToggle, {
        bindings: [
          inputBinding('value', value),
          inputBinding('ariaLabel', signal('Bold')),
          inputBinding('variant', signal('default')),
        ],
      })

      const button = screen.getByRole('button')
      const expectedClasses = toggleVariants({ variant: 'default', size: 'default' }).split(' ')
      expectedClasses.forEach(cls => {
        expect(button).toHaveClass(cls)
      })
    })

    it('applies outline type variant classes', async () => {
      const value = signal(false)
      await render(UiToggle, {
        bindings: [
          inputBinding('value', value),
          inputBinding('ariaLabel', signal('Bold')),
          inputBinding('variant', signal('outline')),
        ],
      })

      const button = screen.getByRole('button')
      const expectedClasses = toggleVariants({ variant: 'outline', size: 'default' }).split(' ')
      expectedClasses.forEach(cls => {
        expect(button).toHaveClass(cls)
      })
    })
  })

  describe('Size Variants', () => {
    it('applies default size classes', async () => {
      const value = signal(false)
      await render(UiToggle, {
        bindings: [
          inputBinding('value', value),
          inputBinding('ariaLabel', signal('Bold')),
          inputBinding('size', signal('default')),
        ],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('h-8')
    })

    it('applies small size classes', async () => {
      const value = signal(false)
      await render(UiToggle, {
        bindings: [
          inputBinding('value', value),
          inputBinding('ariaLabel', signal('Bold')),
          inputBinding('size', signal('sm')),
        ],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('h-7')
    })

    it('applies large size classes', async () => {
      const value = signal(false)
      await render(UiToggle, {
        bindings: [
          inputBinding('value', value),
          inputBinding('ariaLabel', signal('Bold')),
          inputBinding('size', signal('lg')),
        ],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('h-9')
    })
  })

  describe('Disabled State', () => {
    it('disables the button when disabled is true', async () => {
      const value = signal(false)
      await render(UiToggle, {
        bindings: [
          inputBinding('value', value),
          inputBinding('ariaLabel', signal('Bold')),
          inputBinding('disabled', signal(true)),
        ],
      })

      const button = screen.getByRole('button')
      expect(button).toBeDisabled()
    })

    it('prevents toggle when disabled', async () => {
      const value = signal(false)
      await render(UiToggle, {
        bindings: [
          inputBinding('value', value),
          inputBinding('ariaLabel', signal('Bold')),
          inputBinding('disabled', signal(true)),
        ],
      })

      const button = screen.getByRole('button')
      await userEvent.click(button)

      expect(button).toHaveAttribute('data-state', 'off')
      expect(button).toHaveAttribute('aria-pressed', 'false')
    })

    it('applies disabled state via setDisabledState', async () => {
      const value = signal(false)
      const r = await render(UiToggle, {
        bindings: [inputBinding('value', value), inputBinding('ariaLabel', signal('Bold'))],
      })

      const component = r.fixture.componentInstance
      component.setDisabledState(true)
      r.fixture.detectChanges()

      const button = screen.getByRole('button')
      expect(button).toBeDisabled()
    })

    it('prevents toggle when disabled via setDisabledState', async () => {
      const value = signal(true)
      const r = await render(UiToggle, {
        bindings: [inputBinding('value', value), inputBinding('ariaLabel', signal('Bold'))],
      })

      const component = r.fixture.componentInstance
      component.setDisabledState(true)
      r.fixture.detectChanges()

      const button = screen.getByRole('button')
      await userEvent.click(button)

      expect(button).toHaveAttribute('aria-pressed', 'true')
      expect(button).toHaveAttribute('data-state', 'on')
    })
  })

  describe('ControlValueAccessor', () => {
    it('implements writeValue to update value state', async () => {
      const value = signal(false)
      const r = await render(UiToggle, {
        bindings: [inputBinding('value', value), inputBinding('ariaLabel', signal('Bold'))],
      })

      const component = r.fixture.componentInstance
      component.writeValue(true)
      r.fixture.detectChanges()

      const button = screen.getByRole('button')
      expect(button).toHaveAttribute('aria-pressed', 'true')
      expect(button).toHaveAttribute('data-state', 'on')
    })

    it('emits valueChange when toggle is clicked', async () => {
      const value = signal(false)
      const onChangeMock = jest.fn()
      await render(UiToggle, {
        bindings: [
          inputBinding('value', value),
          inputBinding('ariaLabel', signal('Bold')),
          outputBinding('valueChange', onChangeMock),
        ],
      })

      const button = screen.getByRole('button')
      await userEvent.click(button)

      expect(onChangeMock).toHaveBeenCalledWith(true)
    })

    it('emits nothing on a form write, and valueChange once on a click', async () => {
      const onChangeMock = jest.fn()
      const r = await render(UiToggle, {
        bindings: [inputBinding('ariaLabel', signal('Bold')), outputBinding('valueChange', onChangeMock)],
      })

      r.fixture.componentInstance.writeValue(true)
      r.fixture.detectChanges()
      expect(onChangeMock).not.toHaveBeenCalled()

      await userEvent.click(screen.getByRole('button'))
      expect(onChangeMock.mock.calls).toEqual([[false]])
    })

    it('keeps a form disable through a change of the disabled input, and emits nothing for it', async () => {
      const disabled = signal(true)
      const onChangeMock = jest.fn()
      const r = await render(UiToggle, {
        bindings: [
          inputBinding('ariaLabel', signal('Bold')),
          inputBinding('disabled', disabled),
          outputBinding('valueChange', onChangeMock),
        ],
      })

      r.fixture.componentInstance.setDisabledState(true)
      disabled.set(false)
      r.fixture.detectChanges()

      const button = screen.getByRole('button')
      expect(button).toBeDisabled()
      await userEvent.click(button)
      expect(onChangeMock).not.toHaveBeenCalled()
      expect(reflectComponentType(UiToggle)?.outputs.map(output => output.propName)).not.toContain('disabledChange')
    })

    it('marks the form control as touched when the toggle loses focus, not when it is clicked', async () => {
      await TestBed.configureTestingModule({
        imports: [ToggleFormHostComponent, ReactiveFormsModule],
      }).compileComponents()

      const fixture = TestBed.createComponent(ToggleFormHostComponent)
      fixture.detectChanges()

      const button = screen.getByRole('button')
      await userEvent.click(button)
      expect(fixture.componentInstance.control.touched).toBe(false)

      await userEvent.tab()
      expect(fixture.componentInstance.control.touched).toBe(true)
    })
  })

  describe('Custom Classes', () => {
    it('applies custom classes via class input', async () => {
      const value = signal(false)
      await render(UiToggle, {
        bindings: [
          inputBinding('value', value),
          inputBinding('ariaLabel', signal('Bold')),
          inputBinding('class', signal('custom-class another-class')),
        ],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('custom-class')
      expect(button).toHaveClass('another-class')
    })
  })

  describe('Accessibility', () => {
    it('has aria-label from ariaLabel input', async () => {
      const value = signal(false)
      await render(UiToggle, {
        bindings: [inputBinding('value', value), inputBinding('ariaLabel', signal('Bold text'))],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveAttribute('aria-label', 'Bold text')
    })

    it('updates aria-pressed attribute when toggled', async () => {
      const value = signal(false)
      await render(UiToggle, {
        bindings: [inputBinding('value', value), inputBinding('ariaLabel', signal('Bold'))],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveAttribute('aria-pressed', 'false')

      await userEvent.click(button)
      expect(button).toHaveAttribute('aria-pressed', 'true')
    })
  })
})
