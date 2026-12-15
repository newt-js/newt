import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { TestBed }                 from '@angular/core/testing'
import { UiInput }                 from '@newt-js/ui/input'
// --------------------------------------------------------
import { UiInputGroup }            from './input-group'
import { UiInputGroupAddon }       from './input-group'
import { UiInputGroupButton }      from './input-group'
import { UiInputGroupText }        from './input-group'

@Component({
  imports: [
    UiInputGroup,
    UiInputGroupAddon,
    UiInputGroupButton,
    UiInputGroupText,
    UiInput,
  ],
  template: `
    <ui-input-group>
      <ui-input-group-addon>
        <span ui-input-group-text>https://</span>
      </ui-input-group-addon>
      <input ui-input placeholder="example.com" />
      <ui-input-group-addon align="inline-end">
        <button type="button" ui-input-group-button>Go</button>
      </ui-input-group-addon>
    </ui-input-group>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostComponent {}

describe('UiInputGroup', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents()
  })

  it('renders the group with role and data-slot', () => {
    const fixture = TestBed.createComponent(TestHostComponent)
    fixture.detectChanges()

    const group = fixture.nativeElement.querySelector('[data-slot=input-group]')
    expect(group).toBeTruthy()
    expect(group.getAttribute('role')).toBe('group')
  })

  it('renders addons with data-align attribute', () => {
    const fixture = TestBed.createComponent(TestHostComponent)
    fixture.detectChanges()

    const addons = fixture.nativeElement.querySelectorAll('[data-slot=input-group-addon]')
    expect(addons.length).toBe(2)
    expect(addons[0].getAttribute('data-align')).toBe('inline-start')
    expect(addons[1].getAttribute('data-align')).toBe('inline-end')
  })

  it('marks the inner input with data-slot=input-group-control', () => {
    const fixture = TestBed.createComponent(TestHostComponent)
    fixture.detectChanges()

    const input = fixture.nativeElement.querySelector('input')
    expect(input.getAttribute('data-slot')).toBe('input-group-control')
  })

  it('focuses the input when the addon is clicked', () => {
    const fixture = TestBed.createComponent(TestHostComponent)
    fixture.detectChanges()

    const startAddon = fixture.nativeElement.querySelector('[data-align=inline-start]')
    const input = fixture.nativeElement.querySelector('input')
    startAddon.click()

    expect(document.activeElement).toBe(input)
  })
})
