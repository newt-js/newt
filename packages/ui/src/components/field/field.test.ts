import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { By }                      from '@angular/platform-browser'
import { render }                  from '@testing-library/angular'
// --------------------------------------------------------
import { UiField }                 from './field'
import { UiFieldContent }          from './field'
import { UiFieldDescription }      from './field'
import { UiFieldError }            from './field'
import { UiFieldGroup }            from './field'
import { UiFieldLabel }            from './field'
import { UiFieldLegend }           from './field'
import { UiFieldSeparator }        from './field'
import { UiFieldSet }              from './field'
import { UiFieldTitle }            from './field'

describe('UiField', () => {
  it('creates a vertical field with role group', async () => {
    @Component({
      imports: [UiField],
      template: `
        <ui-field>content</ui-field>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const field = fixture.debugElement.query(By.directive(UiField)).nativeElement as HTMLElement
    expect(field.getAttribute('role')).toBe('group')
    expect(field.getAttribute('data-slot')).toBe('field')
    expect(field.getAttribute('data-orientation')).toBe('vertical')
    expect(field.className).toContain('flex-col')
  })

  it('applies horizontal orientation', async () => {
    @Component({
      imports: [UiField],
      template: `
        <ui-field orientation="horizontal">content</ui-field>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const field = fixture.debugElement.query(By.directive(UiField)).nativeElement as HTMLElement
    expect(field.getAttribute('data-orientation')).toBe('horizontal')
    expect(field.className).toContain('flex-row')
  })
})

describe('UiFieldSet', () => {
  it('renders with data-slot=field-set', async () => {
    @Component({
      imports: [UiFieldSet],
      template: `
        <fieldset ui-field-set>content</fieldset>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const fs = fixture.debugElement.query(By.directive(UiFieldSet)).nativeElement as HTMLElement
    expect(fs.tagName).toBe('FIELDSET')
    expect(fs.getAttribute('data-slot')).toBe('field-set')
  })
})

describe('UiFieldLegend', () => {
  it('uses variant=legend by default', async () => {
    @Component({
      imports: [UiFieldLegend],
      template: `
        <legend ui-field-legend>Legend</legend>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const el = fixture.debugElement.query(By.directive(UiFieldLegend)).nativeElement as HTMLElement
    expect(el.getAttribute('data-variant')).toBe('legend')
  })

  it('accepts variant=label', async () => {
    @Component({
      imports: [UiFieldLegend],
      template: `
        <legend ui-field-legend variant="label">Legend</legend>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const el = fixture.debugElement.query(By.directive(UiFieldLegend)).nativeElement as HTMLElement
    expect(el.getAttribute('data-variant')).toBe('label')
  })
})

describe('UiFieldError', () => {
  it('renders single error message', async () => {
    @Component({
      imports: [UiFieldError],
      template: `
        <ui-field-error [errors]="errors" />
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {
      errors = [{ message: 'Required field' }]
    }

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const el = fixture.debugElement.query(By.directive(UiFieldError)).nativeElement as HTMLElement
    expect(el.getAttribute('role')).toBe('alert')
    expect(el.textContent?.trim()).toBe('Required field')
  })

  it('renders multiple errors as a list and dedupes by message', async () => {
    @Component({
      imports: [UiFieldError],
      template: `
        <ui-field-error [errors]="errors" />
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {
      errors = [{ message: 'Too short' }, { message: 'Too short' }, { message: 'Must be a number' }]
    }

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const el = fixture.debugElement.query(By.directive(UiFieldError)).nativeElement as HTMLElement
    const items = el.querySelectorAll('li')
    expect(items.length).toBe(2)
    expect(items[0].textContent?.trim()).toBe('Too short')
    expect(items[1].textContent?.trim()).toBe('Must be a number')
  })

  it('falls back to projected content when no errors are provided', async () => {
    @Component({
      imports: [UiFieldError],
      template: `
        <ui-field-error>Custom message</ui-field-error>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const el = fixture.debugElement.query(By.directive(UiFieldError)).nativeElement as HTMLElement
    expect(el.textContent?.trim()).toBe('Custom message')
  })
})

describe('UiFieldSeparator', () => {
  it('renders the separator line without content by default', async () => {
    @Component({
      imports: [UiFieldSeparator],
      template: `
        <ui-field-separator />
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const el = fixture.debugElement.query(By.directive(UiFieldSeparator)).nativeElement as HTMLElement
    expect(el.getAttribute('data-content')).toBe('false')
    expect(el.querySelector('[data-slot=field-separator-content]')).toBeNull()
  })

  it('renders content span when content is provided', async () => {
    @Component({
      imports: [UiFieldSeparator],
      template: `
        <ui-field-separator content="or" />
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const el = fixture.debugElement.query(By.directive(UiFieldSeparator)).nativeElement as HTMLElement
    expect(el.getAttribute('data-content')).toBe('true')
    const content = el.querySelector('[data-slot=field-separator-content]')
    expect(content?.textContent?.trim()).toBe('or')
  })
})

describe('Field accessory components', () => {
  it('group, content, label, title and description carry their data-slot', async () => {
    @Component({
      imports: [
        UiFieldGroup,
        UiFieldContent,
        UiFieldLabel,
        UiFieldTitle,
        UiFieldDescription,
      ],
      template: `
        <div ui-field-group>
          <div ui-field-content>
            <label ui-field-label>Email</label>
            <p ui-field-description>Help text</p>
          </div>
          <div ui-field-title>Title</div>
        </div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const group = fixture.debugElement.query(By.directive(UiFieldGroup)).nativeElement as HTMLElement
    const content = fixture.debugElement.query(By.directive(UiFieldContent)).nativeElement as HTMLElement
    const label = fixture.debugElement.query(By.directive(UiFieldLabel)).nativeElement as HTMLElement
    const title = fixture.debugElement.query(By.directive(UiFieldTitle)).nativeElement as HTMLElement
    const desc = fixture.debugElement.query(By.directive(UiFieldDescription)).nativeElement as HTMLElement

    expect(group.getAttribute('data-slot')).toBe('field-group')
    expect(content.getAttribute('data-slot')).toBe('field-content')
    expect(label.getAttribute('data-slot')).toBe('field-label')
    expect(title.getAttribute('data-slot')).toBe('field-label')
    expect(desc.getAttribute('data-slot')).toBe('field-description')
  })
})
