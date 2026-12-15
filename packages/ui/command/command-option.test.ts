import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
import { NgIcon }                  from '@ng-icons/core'
import { provideIcons }            from '@ng-icons/core'
import { lucideSearch }            from '@ng-icons/lucide'
// --------------------------------------------------------
import { UiCommandOption }         from './command-option'

@Component({
  selector: 'test-host-component',
  imports: [UiCommandOption, NgIcon],
  template: `
    <ui-command-option
      label="Test Option"
      value="test-value"
      shortcut="⌘K"
      icon="lucideSearch"
      [disabled]="disabled"
      variant="default"
    />
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  viewProviders: [provideIcons({ lucideSearch })],
})
class TestHostComponent {
  disabled = false
}

describe('UiCommandOption', () => {
  let fixture: ComponentFixture<TestHostComponent>
  let component: UiCommandOption
  let hostComponent: TestHostComponent

  beforeEach(async () => {
    fixture = TestBed.createComponent(TestHostComponent)
    hostComponent = fixture.componentInstance
    component = fixture.debugElement.query(By.directive(UiCommandOption)).componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should render label text', () => {
    const element = fixture.nativeElement
    expect(element.textContent).toContain('Test Option')
  })

  it('should show shortcut when provided', () => {
    const element = fixture.nativeElement
    expect(element.textContent).toContain('⌘K')
  })

  it('should show icon when provided', () => {
    const iconElement = fixture.nativeElement.querySelector('ng-icon')
    expect(iconElement).toBeTruthy()
  })

  it('should apply disabled state', () => {
    hostComponent.disabled = true
    fixture.detectChanges()

    const optionElement = fixture.nativeElement.querySelector('[role="option"]')
    expect(optionElement.getAttribute('data-disabled')).toBe('true')
  })

  it('should apply selected state', () => {
    component.setSelected(true)
    fixture.detectChanges()

    const optionElement = fixture.nativeElement.querySelector('[role="option"]')
    expect(optionElement.getAttribute('aria-selected')).toBe('true')
  })

  it('should have proper ARIA attributes', () => {
    const optionElement = fixture.nativeElement.querySelector('[role="option"]')
    expect(optionElement).toBeTruthy()
    expect(optionElement.getAttribute('aria-selected')).toBe('false')
  })

  it('should handle click interaction', () => {
    jest.spyOn(component, 'onClick')
    const optionElement = fixture.nativeElement.querySelector('[role="option"]')

    optionElement.click()
    expect(component.onClick).toHaveBeenCalled()
  })
})
