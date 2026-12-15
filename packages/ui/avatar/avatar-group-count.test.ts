import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
// --------------------------------------------------------
import { UiAvatarGroupCount }      from './avatar-group-count'
import type { UiAvatarSize }       from './avatar.variants'

@Component({
  imports: [UiAvatarGroupCount],
  template: `
    <ui-avatar-group-count [count]="count" [size]="size" [class]="customClass" />
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostComponent {
  count = 3
  size: UiAvatarSize = 'default'
  customClass = ''
}

describe('UiAvatarGroupCount', () => {
  let hostComponent: TestHostComponent
  let countComponent: UiAvatarGroupCount
  let fixture: ComponentFixture<TestHostComponent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(TestHostComponent)
    hostComponent = fixture.componentInstance
    const countDebugElement = fixture.debugElement.query(By.directive(UiAvatarGroupCount))
    countComponent = countDebugElement.componentInstance
    fixture.detectChanges()
  })

  it('creates', () => {
    expect(countComponent).toBeTruthy()
  })

  it('renders the count prefixed with a plus sign', () => {
    const element = fixture.debugElement.query(By.directive(UiAvatarGroupCount)).nativeElement
    expect(element.textContent.trim()).toBe('+3')
  })

  it('updates the rendered count when count changes', () => {
    hostComponent.count = 12
    fixture.detectChanges()

    const element = fixture.debugElement.query(By.directive(UiAvatarGroupCount)).nativeElement
    expect(element.textContent.trim()).toBe('+12')
  })

  it('marks itself with data-slot="avatar" so the group ring/spacing rules apply', () => {
    const element = fixture.debugElement.query(By.directive(UiAvatarGroupCount)).nativeElement
    expect(element.getAttribute('data-slot')).toBe('avatar')
  })

  describe('Size variants', () => {
    it('defaults to the default size', () => {
      expect(countComponent.size()).toBe('default')

      const element = fixture.debugElement.query(By.directive(UiAvatarGroupCount)).nativeElement
      expect(element).toHaveClass('size-8')
      expect(element.getAttribute('data-size')).toBe('default')
    })

    it('applies small size classes', () => {
      hostComponent.size = 'sm'
      fixture.detectChanges()

      const element = fixture.debugElement.query(By.directive(UiAvatarGroupCount)).nativeElement
      expect(element).toHaveClass('size-6')
      expect(element.getAttribute('data-size')).toBe('sm')
    })

    it('applies large size classes', () => {
      hostComponent.size = 'lg'
      fixture.detectChanges()

      const element = fixture.debugElement.query(By.directive(UiAvatarGroupCount)).nativeElement
      expect(element).toHaveClass('size-10')
      expect(element.getAttribute('data-size')).toBe('lg')
    })
  })

  describe('Custom classes', () => {
    it('appends custom classes', () => {
      const customClass = 'test-custom-class'
      hostComponent.customClass = customClass
      fixture.detectChanges()

      const element = fixture.debugElement.query(By.directive(UiAvatarGroupCount)).nativeElement
      expect(element).toHaveClass(customClass)
    })
  })

  describe('Export as', () => {
    it('is exported as avatarGroupCount', () => {
      const countDebugElement = fixture.debugElement.query(By.directive(UiAvatarGroupCount))
      expect(countDebugElement.componentInstance).toBeInstanceOf(UiAvatarGroupCount)
    })
  })
})
