import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
// --------------------------------------------------------
import { UiId }                    from './id'

@Component({
  selector: 'test-host',
  imports: [UiId],
  template: `
    <div uiId="ssr" #z="uiId">test-id</div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostComponent {}

describe('UiId', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TestHostComponent],
    })
  })

  describe('Directive Creation', () => {
    it('when directive applied to element, creates uiId attribute', () => {
      const fixture = TestBed.createComponent(TestHostComponent)
      fixture.detectChanges()
      const directiveElement = fixture.debugElement.nativeElement.querySelector('[uiId]')
      expect(directiveElement).toBeTruthy()
    })

    it('when no custom prefix provided, displays default content', () => {
      const fixture = TestBed.createComponent(TestHostComponent)
      fixture.detectChanges()
      const directiveElement = fixture.debugElement.nativeElement.querySelector('[uiId]')
      expect(directiveElement.textContent.trim()).toBe('test-id')
    })
  })

  describe('ID Generation', () => {
    it('when multiple directive instances created, generates unique identifiers', () => {
      const fixture1 = TestBed.createComponent(TestHostComponent)
      fixture1.detectChanges()
      const fixture2 = TestBed.createComponent(TestHostComponent)
      fixture2.detectChanges()

      const element1 = fixture1.debugElement.nativeElement.querySelector('[uiId]')
      const element2 = fixture2.debugElement.nativeElement.querySelector('[uiId]')

      expect(element1).toBeTruthy()
      expect(element2).toBeTruthy()

      const directives1 = fixture1.debugElement.queryAll(By.directive(UiId))
      const directives2 = fixture2.debugElement.queryAll(By.directive(UiId))

      expect(directives1).toHaveLength(1)
      expect(directives2).toHaveLength(1)

      const directive1 = directives1[0].injector.get(UiId)
      const directive2 = directives2[0].injector.get(UiId)

      const id1 = directive1.id()
      const id2 = directive2.id()

      expect(id1).toBeDefined()
      expect(id2).toBeDefined()
      expect(id1).toMatch(/^ssr-\d+$/)
      expect(id2).toMatch(/^ssr-\d+$/)
      expect(id1).not.toBe(id2)
    })
  })

  describe('Service State Management', () => {
    it('when multiple directive instances created, maintains unique counter state', () => {
      const fixtures = Array.from({ length: 10 }, () => {
        const f = TestBed.createComponent(TestHostComponent)
        f.detectChanges()
        return f
      })

      fixtures.forEach(f => {
        const element = f.debugElement.nativeElement.querySelector('[uiId]')
        expect(element).toBeTruthy()
        expect(element.textContent.trim()).toBe('test-id')
      })

      expect(fixtures).toHaveLength(10)

      const collectedIds = fixtures.map(fixture => {
        const directives = fixture.debugElement.queryAll(By.directive(UiId))
        expect(directives).toHaveLength(1)
        const directive = directives[0].injector.get(UiId)
        return directive.id()
      })

      expect(collectedIds).toHaveLength(10)
      const uniqueIds = new Set(collectedIds)
      expect(uniqueIds.size).toBe(fixtures.length)
    })

    it('when rapid component creation occurs, handles concurrent access safely', () => {
      const fixtures = Array.from({ length: 50 }, () => {
        const f = TestBed.createComponent(TestHostComponent)
        f.detectChanges()
        return f
      })

      fixtures.forEach(f => {
        const element = f.debugElement.nativeElement.querySelector('[uiId]')
        expect(element).toBeTruthy()
        expect(element.textContent.trim()).toBe('test-id')
      })

      expect(fixtures).toHaveLength(50)

      const collectedIds = fixtures.map(fixture => {
        const directives = fixture.debugElement.queryAll(By.directive(UiId))
        expect(directives).toHaveLength(1)
        const directive = directives[0].injector.get(UiId)
        return directive.id()
      })

      const uniqueIds = new Set(collectedIds)
      expect(uniqueIds.size).toBe(fixtures.length)
    })
  })
})
