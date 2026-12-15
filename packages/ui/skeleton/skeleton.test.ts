import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
// --------------------------------------------------------
import { UiSkeleton }              from './skeleton'

@Component({
  imports: [UiSkeleton],
  template: `
    <ui-skeleton class="size-4 rounded-sm" />
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestSkeletonHostComponent {}

describe('UiSkeleton Integration', () => {
  let fixture: ComponentFixture<TestSkeletonHostComponent>
  let component: TestSkeletonHostComponent

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestSkeletonHostComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(TestSkeletonHostComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create the host component', () => {
    expect(component).toBeDefined()
  })

  it('should render the ui-skeleton component', () => {
    const skeleton = fixture.debugElement.query(By.directive(UiSkeleton))
    expect(skeleton).not.toBeNull()
  })

  it('should apply class "block" to the host element', () => {
    const hostElement = fixture.debugElement.query(By.directive(UiSkeleton)).nativeElement
    expect(hostElement.classList.contains('block')).toBe(true)
  })

  it('should apply projected classes to internal div', () => {
    const internalDiv = fixture.nativeElement.querySelector('ui-skeleton > div')
    expect(internalDiv).not.toBeNull()
    expect(internalDiv.className).toContain('size-4')
    expect(internalDiv.className).toContain('rounded-sm')
  })
})
