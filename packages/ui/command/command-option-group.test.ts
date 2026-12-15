import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
// --------------------------------------------------------
import { UiCommandOptionGroup }    from './command-option-group'

@Component({
  selector: 'test-host-component',
  imports: [UiCommandOptionGroup],
  template: `
    <ui-command-option-group label="Test Group" class="text-lg">
      <div>Content</div>
    </ui-command-option-group>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostComponent {}

describe('UiCommandOptionGroup', () => {
  let fixture: ComponentFixture<TestHostComponent>
  let component: UiCommandOptionGroup

  beforeEach(async () => {
    fixture = TestBed.createComponent(TestHostComponent)
    component = fixture.debugElement.query(By.directive(UiCommandOptionGroup)).componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should render group label', () => {
    const element = fixture.nativeElement
    expect(element.textContent).toContain('Test Group')
  })

  it('should render content', () => {
    const element = fixture.nativeElement
    expect(element.textContent).toContain('Content')
  })

  it('should have proper ARIA roles', () => {
    const groupElements = fixture.nativeElement.querySelectorAll('[role="group"]')
    expect(groupElements.length).toBeGreaterThan(0)
  })

  it('should apply custom classes', () => {
    const element = fixture.nativeElement.querySelector('[role="group"]')
    expect(element.className).toContain('text-lg')
  })
})
