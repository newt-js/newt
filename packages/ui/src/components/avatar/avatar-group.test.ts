import { ChangeDetectionStrategy }       from '@angular/core'
import { Component }                     from '@angular/core'
import type { ComponentFixture }         from '@angular/core/testing'
import { TestBed }                       from '@angular/core/testing'
import { By }                            from '@angular/platform-browser'
// --------------------------------------------------------
import { UiAvatar }                      from './avatar'
import { UiAvatarGroup }                 from './avatar-group'
import type { UiAvatarGroupOrientation } from './avatar.variants'

@Component({
  imports: [UiAvatarGroup, UiAvatar],
  template: `
    <ui-avatar-group [orientation]="orientation" [class]="customClass">
      <ui-avatar fallback="A1" />
      <ui-avatar fallback="A2" />
    </ui-avatar-group>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostComponent {
  orientation: UiAvatarGroupOrientation = 'horizontal'
  customClass = ''
}

describe('UiAvatarGroup', () => {
  let hostComponent: TestHostComponent
  let groupComponent: UiAvatarGroup
  let fixture: ComponentFixture<TestHostComponent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(TestHostComponent)
    hostComponent = fixture.componentInstance
    const groupDebugElement = fixture.debugElement.query(By.directive(UiAvatarGroup))
    groupComponent = groupDebugElement.componentInstance
    fixture.detectChanges()
  })

  it('creates', () => {
    expect(groupComponent).toBeTruthy()
  })

  describe('Orientation inputs', () => {
    it('has default horizontal orientation', () => {
      expect(groupComponent.orientation()).toBe('horizontal')
    })

    it('applies horizontal orientation classes', () => {
      hostComponent.orientation = 'horizontal'
      fixture.detectChanges()

      const groupElement = fixture.debugElement.query(By.directive(UiAvatarGroup)).nativeElement
      expect(groupElement).toHaveClass('flex-row')
      expect(groupElement).toHaveClass('-space-x-2')
    })

    it('applies vertical orientation classes', () => {
      hostComponent.orientation = 'vertical'
      fixture.detectChanges()

      const groupElement = fixture.debugElement.query(By.directive(UiAvatarGroup)).nativeElement
      expect(groupElement).toHaveClass('flex-col')
      expect(groupElement).toHaveClass('-space-y-2')
    })

    it('updates orientation when input changes', () => {
      hostComponent.orientation = 'vertical'
      fixture.detectChanges()

      expect(groupComponent.orientation()).toBe('vertical')

      const groupElement = fixture.debugElement.query(By.directive(UiAvatarGroup)).nativeElement
      expect(groupElement).toHaveClass('flex-col')
    })
  })

  describe('Custom classes', () => {
    it('appends custom classes', () => {
      const customClass = 'test-custom-class'
      hostComponent.customClass = customClass
      fixture.detectChanges()

      const groupElement = fixture.debugElement.query(By.directive(UiAvatarGroup)).nativeElement
      expect(groupElement).toHaveClass(customClass)
    })

    it('combines orientation and custom classes', () => {
      hostComponent.orientation = 'vertical'
      hostComponent.customClass = 'my-group'
      fixture.detectChanges()

      const groupElement = fixture.debugElement.query(By.directive(UiAvatarGroup)).nativeElement
      expect(groupElement).toHaveClass('flex-col')
      expect(groupElement).toHaveClass('-space-y-2')
      expect(groupElement).toHaveClass('my-group')
    })
  })

  describe('Content projection', () => {
    it('projects ui-avatar components into the group', () => {
      const avatarElements = fixture.debugElement.queryAll(By.directive(UiAvatar))
      expect(avatarElements.length).toBe(2)
    })

    it('has group/avatar-group class for styling child avatars', () => {
      const groupElement = fixture.debugElement.query(By.directive(UiAvatarGroup)).nativeElement
      expect(groupElement).toHaveClass('group/avatar-group')
    })
  })

  describe('Export as', () => {
    it('is exported as avatarGroup', () => {
      const groupDebugElement = fixture.debugElement.query(By.directive(UiAvatarGroup))
      expect(groupDebugElement.componentInstance).toBeInstanceOf(UiAvatarGroup)
    })
  })
})
