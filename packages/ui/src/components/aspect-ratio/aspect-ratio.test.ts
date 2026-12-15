import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
// --------------------------------------------------------
import { UiAspectRatio }           from './aspect-ratio'

@Component({
  imports: [UiAspectRatio],
  template: `
    <div ui-aspect-ratio [ratio]="ratio" [class]="customClass">
      <img data-testid="content" src="/cover.png" alt="Cover" class="size-full object-cover" />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostComponent {
  ratio: number | string = 16 / 9
  customClass = ''
}

@Component({
  imports: [UiAspectRatio],
  template: `
    <ui-aspect-ratio [ratio]="ratio">
      <span data-testid="content">content</span>
    </ui-aspect-ratio>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestElementHostComponent {
  ratio: number | string = '1'
}

describe('UiAspectRatio', () => {
  describe('[ui-aspect-ratio] (attribute selector)', () => {
    let hostComponent: TestHostComponent
    let fixture: ComponentFixture<TestHostComponent>

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [TestHostComponent],
      }).compileComponents()

      fixture = TestBed.createComponent(TestHostComponent)
      hostComponent = fixture.componentInstance
      fixture.detectChanges()
    })

    it('should create', () => {
      expect(fixture.debugElement.query(By.directive(UiAspectRatio))).toBeTruthy()
    })

    describe('ratio input', () => {
      it('should apply the numeric ratio through the native CSS aspect-ratio property', () => {
        const host: HTMLElement = fixture.debugElement.query(By.directive(UiAspectRatio)).nativeElement

        // The CSSOM always serializes a <ratio> in its two-component form,
        // even when a single number was specified (e.g. '1' -> '1 / 1').
        expect(host.style.aspectRatio).toBe(`${16 / 9} / 1`)
      })

      it('should default to a square ratio ("1") when ratio is not provided', () => {
        hostComponent.ratio = '1'
        fixture.detectChanges()

        const host: HTMLElement = fixture.debugElement.query(By.directive(UiAspectRatio)).nativeElement
        expect(host.style.aspectRatio).toBe('1 / 1')
      })

      it('should accept a string ratio', () => {
        hostComponent.ratio = '4 / 3'
        fixture.detectChanges()

        const host: HTMLElement = fixture.debugElement.query(By.directive(UiAspectRatio)).nativeElement
        expect(host.style.aspectRatio).toBe('4 / 3')
      })
    })

    describe('class input', () => {
      it('should apply the block class from aspectRatioVariants()', () => {
        const host: HTMLElement = fixture.debugElement.query(By.directive(UiAspectRatio)).nativeElement
        expect(host).toHaveClass('block')
      })

      it('should merge custom classes with the host defaults, custom classes last', () => {
        hostComponent.customClass = 'overflow-hidden rounded-lg'
        fixture.detectChanges()

        const host: HTMLElement = fixture.debugElement.query(By.directive(UiAspectRatio)).nativeElement
        expect(host).toHaveClass('block')
        expect(host).toHaveClass('overflow-hidden')
        expect(host).toHaveClass('rounded-lg')
      })
    })

    describe('content projection', () => {
      it('should project content without adding an intermediate DOM node', () => {
        const host: HTMLElement = fixture.debugElement.query(By.directive(UiAspectRatio)).nativeElement

        // The projected <img> must be a direct child of the host, with no wrapper.
        expect(host.firstElementChild?.getAttribute('data-testid')).toBe('content')
      })
    })

    describe('accessibility', () => {
      it('should set data-slot="aspect-ratio" on the host', () => {
        const host: HTMLElement = fixture.debugElement.query(By.directive(UiAspectRatio)).nativeElement
        expect(host.getAttribute('data-slot')).toBe('aspect-ratio')
      })

      it('should not add any ARIA role or attribute that would hide projected content from assistive tech', () => {
        const host: HTMLElement = fixture.debugElement.query(By.directive(UiAspectRatio)).nativeElement
        expect(host.getAttribute('role')).toBeNull()
        expect(host.getAttribute('aria-hidden')).toBeNull()
      })
    })
  })

  describe('ui-aspect-ratio (element selector)', () => {
    let fixture: ComponentFixture<TestElementHostComponent>

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [TestElementHostComponent],
      }).compileComponents()

      fixture = TestBed.createComponent(TestElementHostComponent)
      fixture.detectChanges()
    })

    it('should render as ui-aspect-ratio and apply the ratio', () => {
      const host: HTMLElement = fixture.debugElement.query(By.directive(UiAspectRatio)).nativeElement

      expect(host.tagName.toLowerCase()).toBe('ui-aspect-ratio')
      expect(host.style.aspectRatio).toBe('1 / 1')
    })

    it('should apply the block class from aspectRatioVariants() regardless of tag form', () => {
      const host: HTMLElement = fixture.debugElement.query(By.directive(UiAspectRatio)).nativeElement
      expect(host).toHaveClass('block')
    })
  })
})
