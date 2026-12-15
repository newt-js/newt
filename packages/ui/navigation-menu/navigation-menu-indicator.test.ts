import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import type { TemplateRef }          from '@angular/core'
import { viewChild }                 from '@angular/core'
import type { ComponentFixture }     from '@angular/core/testing'
import { TestBed }                   from '@angular/core/testing'
import { By }                        from '@angular/platform-browser'
// --------------------------------------------------------
import { UiNavigationMenuIndicator } from './navigation-menu-indicator'
import { UiNavigationMenuService }   from './navigation-menu.service'

@Component({
  imports: [UiNavigationMenuIndicator],
  template: `
    <div class="relative">
      <button #trigger type="button">Trigger</button>
      <ui-navigation-menu-indicator />
    </div>

    <ng-template #content />
  `,
  providers: [UiNavigationMenuService],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestComponent {
  readonly content = viewChild.required<TemplateRef<void>>('content')
}

describe('UiNavigationMenuIndicator', () => {
  let fixture: ComponentFixture<TestComponent>
  let component: TestComponent
  let indicator: HTMLElement
  let service: UiNavigationMenuService

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(TestComponent)
    component = fixture.componentInstance
    fixture.detectChanges()

    const debugElement = fixture.debugElement.query(By.directive(UiNavigationMenuIndicator))
    indicator = debugElement.nativeElement
    service = debugElement.injector.get(UiNavigationMenuService)
  })

  it('should create hidden and out of the accessibility tree', () => {
    expect(indicator).toBeTruthy()
    expect(indicator.getAttribute('data-state')).toBe('hidden')
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
  })

  it('should render the rotated arrow', () => {
    expect(indicator.querySelector('.rotate-45')).not.toBeNull()
  })

  it('should become visible once a trigger owns the viewport', () => {
    service.open({
      index: 0,
      template: component.content(),
      element: fixture.nativeElement.querySelector('button'),
    })
    fixture.detectChanges()

    expect(indicator.getAttribute('data-state')).toBe('visible')
    expect(indicator.style.opacity).toBe('1')
  })

  it('should hide again when the viewport closes', () => {
    service.open({
      index: 0,
      template: component.content(),
      element: fixture.nativeElement.querySelector('button'),
    })
    fixture.detectChanges()

    service.close()
    fixture.detectChanges()

    expect(indicator.getAttribute('data-state')).toBe('hidden')
    expect(indicator.style.opacity).toBe('0')
  })
})
