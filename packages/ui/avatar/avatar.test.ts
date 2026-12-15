import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
import { provideIcons }            from '@ng-icons/core'
import { lucideCheck }             from '@ng-icons/lucide'
// --------------------------------------------------------
import { UiAvatar }                from './avatar'
import type { UiAvatarSize }       from './avatar.variants'

@Component({
  imports: [UiAvatar],
  template: `
    <ui-avatar
      [size]="size"
      [src]="src"
      [alt]="alt"
      [fallback]="fallback"
      [showBadge]="showBadge"
      [badgeIcon]="badgeIcon"
      [badgeClass]="badgeClass"
      [priority]="priority"
      [class]="customClass"
    />
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  viewProviders: [provideIcons({ lucideCheck })],
})
class TestHostComponent {
  size: UiAvatarSize = 'default'
  src: string | undefined = undefined
  alt = ''
  fallback = 'ZA'
  showBadge = false
  badgeIcon = ''
  badgeClass = ''
  priority = false
  customClass = ''
}

describe('UiAvatar', () => {
  let hostComponent: TestHostComponent
  let avatarComponent: UiAvatar
  let fixture: ComponentFixture<TestHostComponent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(TestHostComponent)
    hostComponent = fixture.componentInstance
    const avatarDebugElement = fixture.debugElement.query(By.directive(UiAvatar))
    avatarComponent = avatarDebugElement.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(avatarComponent).toBeTruthy()
  })

  describe('Variant inputs', () => {
    it('should have default values for inputs', () => {
      hostComponent.size = 'default'
      hostComponent.src = undefined
      hostComponent.alt = ''
      hostComponent.fallback = ''
      fixture.detectChanges()

      expect(avatarComponent.size()).toBe('default')
      expect(avatarComponent.src()).toBeUndefined()
      expect(avatarComponent.alt()).toBe('')
      expect(avatarComponent.fallback()).toBe('')
    })

    it('should apply correct classes based on variants', () => {
      hostComponent.size = 'lg'
      fixture.detectChanges()

      const avatarElement = fixture.debugElement.query(By.directive(UiAvatar)).nativeElement

      expect(avatarElement).toHaveClass('size-10')
      expect(avatarElement).toHaveClass('rounded-full')
    })

    it('should append custom classes', () => {
      const customClass = 'test-custom-class'
      hostComponent.customClass = customClass
      fixture.detectChanges()

      const avatarElement = fixture.debugElement.query(By.directive(UiAvatar)).nativeElement
      expect(avatarElement).toHaveClass(customClass)
    })

    it('should apply small size classes', () => {
      hostComponent.size = 'sm'
      fixture.detectChanges()

      const avatarElement = fixture.debugElement.query(By.directive(UiAvatar)).nativeElement
      expect(avatarElement).toHaveClass('size-6')
    })

    it('should apply medium size classes', () => {
      hostComponent.size = 'lg'
      fixture.detectChanges()

      const avatarElement = fixture.debugElement.query(By.directive(UiAvatar)).nativeElement
      expect(avatarElement).toHaveClass('size-10')
    })
  })

  describe('Image display', () => {
    it('should display image when URL is provided', () => {
      hostComponent.src = 'test-url.jpg'
      hostComponent.alt = 'Test Alt'
      fixture.detectChanges()

      const imgElement = fixture.debugElement.query(By.css('img'))
      expect(imgElement).toBeTruthy()
      expect(imgElement.nativeElement.src).toContain('test-url.jpg')
      expect(imgElement.nativeElement.alt).toBe('Test Alt')
    })

    it('should use empty alt text when not provided', () => {
      hostComponent.src = 'test-url.jpg'
      fixture.detectChanges()

      const imgElement = fixture.debugElement.query(By.css('img'))
      expect(imgElement.nativeElement.alt).toBe('')
    })

    it('should display fallback text when no image URL is provided', () => {
      hostComponent.fallback = 'AB'
      fixture.detectChanges()

      const fallbackElement = fixture.debugElement.query(By.css('span.text-sm'))
      expect(fallbackElement).toBeTruthy()
      expect(fallbackElement.nativeElement.textContent.trim()).toBe('AB')
    })

    it('renders the fallback on the very first render with no intermediate frame', () => {
      // Fresh fixture so no prior detectChanges() has run.
      const freshFixture = TestBed.createComponent(TestHostComponent)
      freshFixture.componentInstance.src = undefined
      freshFixture.componentInstance.fallback = 'ZA'
      freshFixture.detectChanges()

      const fallbackElement = freshFixture.debugElement.query(By.css('span.text-sm'))
      expect(fallbackElement).toBeTruthy()
      expect(fallbackElement.nativeElement.textContent.trim()).toBe('ZA')
    })

    it('keeps the fallback mounted underneath the image while it loads, both out of flex flow', () => {
      hostComponent.fallback = 'ZA'
      hostComponent.src = 'loading-image.jpg'
      fixture.detectChanges()

      const fallbackElement = fixture.debugElement.query(By.css('span.text-sm'))
      const imgElement = fixture.debugElement.query(By.css('img'))

      // Both nodes coexist during the load window ...
      expect(fallbackElement).toBeTruthy()
      expect(imgElement).toBeTruthy()
      // ... but neither is a flex sibling that can be squeezed: both are taken out of flow.
      expect(fallbackElement.nativeElement).toHaveClass('absolute')
      expect(fallbackElement.nativeElement).toHaveClass('inset-0')
      expect(imgElement.nativeElement).toHaveClass('absolute')
      expect(imgElement.nativeElement).toHaveClass('inset-0')
      // The image is not painted in until it loads.
      expect(imgElement.nativeElement).toHaveClass('opacity-0')
      expect(imgElement.nativeElement).not.toHaveClass('opacity-100')

      imgElement.nativeElement.dispatchEvent(new Event('load'))
      fixture.detectChanges()

      expect(imgElement.nativeElement).toHaveClass('opacity-100')
    })

    it('sizes the img element to match size (sm 24 / default 32 / lg 40)', () => {
      hostComponent.src = 'test-url.jpg'

      hostComponent.size = 'sm'
      fixture.detectChanges()
      let imgElement = fixture.debugElement.query(By.css('img')).nativeElement
      expect(imgElement.getAttribute('width')).toBe('24')
      expect(imgElement.getAttribute('height')).toBe('24')

      hostComponent.size = 'default'
      fixture.detectChanges()
      imgElement = fixture.debugElement.query(By.css('img')).nativeElement
      expect(imgElement.getAttribute('width')).toBe('32')
      expect(imgElement.getAttribute('height')).toBe('32')

      hostComponent.size = 'lg'
      fixture.detectChanges()
      imgElement = fixture.debugElement.query(By.css('img')).nativeElement
      expect(imgElement.getAttribute('width')).toBe('40')
      expect(imgElement.getAttribute('height')).toBe('40')
    })

    it('loads the image eagerly instead of deferring the request', () => {
      hostComponent.src = 'test-url.jpg'
      fixture.detectChanges()

      const imgElement = fixture.debugElement.query(By.css('img')).nativeElement
      expect(imgElement.getAttribute('loading')).toBe('eager')
    })

    it('hides the fallback from assistive tech once the image has loaded', () => {
      hostComponent.fallback = 'ZA'
      hostComponent.src = 'test-url.jpg'
      fixture.detectChanges()

      let fallbackElement = fixture.debugElement.query(By.css('span.text-sm')).nativeElement
      expect(fallbackElement.getAttribute('aria-hidden')).toBeNull()

      const imgElement = fixture.debugElement.query(By.css('img')).nativeElement
      imgElement.dispatchEvent(new Event('load'))
      fixture.detectChanges()

      fallbackElement = fixture.debugElement.query(By.css('span.text-sm')).nativeElement
      expect(fallbackElement.getAttribute('aria-hidden')).toBe('true')
    })

    it('should handle image load event correctly', () => {
      hostComponent.src = 'valid-image.jpg'
      fixture.detectChanges()

      const imgElement = fixture.debugElement.query(By.css('img')).nativeElement
      expect(imgElement.src).toContain('valid-image.jpg')

      imgElement.dispatchEvent(new Event('load'))
      fixture.detectChanges()

      expect(imgElement).toBeVisible()
    })

    it('handles image error event and resets state when src changes', () => {
      hostComponent.src = 'invalid-image.jpg'
      fixture.detectChanges()

      const imgElement = fixture.debugElement.query(By.css('img')).nativeElement
      expect(imgElement.src).toContain('invalid-image.jpg')

      imgElement.dispatchEvent(new Event('error'))
      fixture.detectChanges()

      expect(imgElement).not.toBeVisible()

      hostComponent.src = 'fallback-image.jpg'
      fixture.detectChanges()

      const imgElementAfterChange = fixture.debugElement.query(By.css('img')).nativeElement

      expect(imgElementAfterChange.src).toContain('fallback-image.jpg')
      expect(imgElementAfterChange).toBeVisible()
    })
  })

  describe('Badge feature', () => {
    it('does not render badge by default when showBadge is false', () => {
      hostComponent.showBadge = false
      fixture.detectChanges()

      const badgeElement = fixture.debugElement.query(By.css('[data-slot="avatar"] > div'))
      expect(badgeElement).toBeFalsy()
    })

    it('renders badge when showBadge is true', () => {
      hostComponent.showBadge = true
      fixture.detectChanges()

      const badgeElement = fixture.debugElement.query(By.css('[data-slot="avatar"] > div'))
      expect(badgeElement).toBeTruthy()
    })

    it('applies correct badge classes', () => {
      hostComponent.showBadge = true
      fixture.detectChanges()

      const badgeElement = fixture.debugElement.query(By.css('[data-slot="avatar"] > div')).nativeElement
      expect(badgeElement).toHaveClass('absolute')
      expect(badgeElement).toHaveClass('end-0')
      expect(badgeElement).toHaveClass('bottom-0')
      expect(badgeElement).toHaveClass('z-10')
    })

    it('applies custom badge classes via badgeClass input', () => {
      const customBadgeClass = 'custom-badge-class'
      hostComponent.showBadge = true
      hostComponent.badgeClass = customBadgeClass
      fixture.detectChanges()

      const badgeElement = fixture.debugElement.query(By.css('[data-slot="avatar"] > div')).nativeElement
      expect(badgeElement.classList.contains(customBadgeClass)).toBeTruthy()
    })

    it('renders badge icon when badgeIcon is provided', () => {
      hostComponent.showBadge = true
      hostComponent.badgeIcon = 'lucideCheck'
      fixture.detectChanges()

      const iconElement = fixture.debugElement.query(By.css('ng-icon'))
      expect(iconElement).toBeTruthy()
    })

    it('does not render badge icon when badgeIcon is empty', () => {
      hostComponent.showBadge = true
      hostComponent.badgeIcon = ''
      fixture.detectChanges()

      const iconElement = fixture.debugElement.query(By.css('ng-icon'))
      expect(iconElement).toBeFalsy()
    })

    it('applies size-specific badge classes for sm size', () => {
      hostComponent.size = 'sm'
      hostComponent.showBadge = true
      fixture.detectChanges()

      const avatarElement = fixture.debugElement.query(By.directive(UiAvatar)).nativeElement
      expect(avatarElement.getAttribute('data-size')).toBe('sm')
    })

    it('applies size-specific badge classes for lg size', () => {
      hostComponent.size = 'lg'
      hostComponent.showBadge = true
      fixture.detectChanges()

      const avatarElement = fixture.debugElement.query(By.directive(UiAvatar)).nativeElement
      expect(avatarElement.getAttribute('data-size')).toBe('lg')
    })
  })

  describe('Image priority', () => {
    it('renders img with priority attribute when priority is true', () => {
      hostComponent.src = 'test-url.jpg'
      hostComponent.priority = true
      fixture.detectChanges()

      const imgElement = fixture.debugElement.query(By.css('img')).nativeElement
      expect(imgElement.getAttribute('fetchpriority')).toBe('high')
    })

    it('renders img without priority attribute when priority is false', () => {
      hostComponent.src = 'test-url.jpg'
      hostComponent.priority = false
      fixture.detectChanges()

      const imgElement = fixture.debugElement.query(By.css('img')).nativeElement
      expect(imgElement.getAttribute('fetchpriority')).toBe('auto')
    })
  })

  describe('State reset on src change (linkedSignal)', () => {
    it('resets the loaded (opacity-100) state synchronously — no frame with the previous src still marked loaded', () => {
      hostComponent.src = 'valid-image.jpg'
      fixture.detectChanges()

      const imgElement = fixture.debugElement.query(By.css('img')).nativeElement
      imgElement.dispatchEvent(new Event('load'))
      fixture.detectChanges()

      expect(imgElement).toHaveClass('opacity-100')

      hostComponent.src = 'another-image.jpg'
      fixture.detectChanges()

      // No extra tick/effect flush needed: the reset is synchronous with the src change,
      // so the very next render already reflects the new (unloaded) image.
      const newImgElement = fixture.debugElement.query(By.css('img')).nativeElement
      expect(newImgElement).toHaveClass('opacity-0')
      expect(newImgElement).not.toHaveClass('opacity-100')
    })

    it('resets image error state when src changes', () => {
      hostComponent.src = 'invalid-image.jpg'
      fixture.detectChanges()

      const imgElement = fixture.debugElement.query(By.css('img')).nativeElement
      imgElement.dispatchEvent(new Event('error'))
      fixture.detectChanges()

      expect(imgElement).not.toBeVisible()

      hostComponent.src = 'new-valid-image.jpg'
      fixture.detectChanges()

      const newImgElement = fixture.debugElement.query(By.css('img')).nativeElement
      expect(newImgElement.src).toContain('new-valid-image.jpg')
      expect(newImgElement).toBeVisible()
    })

    it('resets image loaded state when src changes', () => {
      hostComponent.src = 'valid-image.jpg'
      fixture.detectChanges()

      const imgElement = fixture.debugElement.query(By.css('img')).nativeElement
      imgElement.dispatchEvent(new Event('load'))
      fixture.detectChanges()

      expect(imgElement).toBeVisible()

      hostComponent.src = 'another-image.jpg'
      fixture.detectChanges()

      const newImgElement = fixture.debugElement.query(By.css('img')).nativeElement
      expect(newImgElement.src).toContain('another-image.jpg')
    })
  })
})
