import { ChangeDetectionStrategy }         from '@angular/core'
import { Component }                       from '@angular/core'
import type { Type }                       from '@angular/core'
import type { ComponentFixture }           from '@angular/core/testing'
import { TestBed }                         from '@angular/core/testing'
import { By }                              from '@angular/platform-browser'
// --------------------------------------------------------
import { UiQuestionnaire }                 from './questionnaire'
import { UiQuestionnaireNavigationButton } from './questionnaire-navigation'
import { UiQuestionnaireNext }             from './questionnaire-navigation'
import { UiQuestionnairePrevious }         from './questionnaire-navigation'
import { UiQuestionnaireSkip }             from './questionnaire-navigation'
import { UiQuestionnaireSubmit }           from './questionnaire-navigation'
import type { UiQuestionnaireItemConfig }  from './questionnaire.types'

@Component({
  imports: [
    UiQuestionnaire,
    UiQuestionnaireNext,
    UiQuestionnairePrevious,
    UiQuestionnaireSkip,
    UiQuestionnaireSubmit,
  ],
  template: `
    <ui-questionnaire [items]="items" [(active)]="active">
      <input type="radio" name="first" value="answered" checked />
      <button class="justify-self-center" type="button" ui-questionnaire-previous [disabled]="previousDisabled">
        Previous
      </button>
      <button type="button" ui-questionnaire-skip [disabled]="skipDisabled">Skip</button>
      <button type="button" ui-questionnaire-next [disabled]="nextDisabled" [loading]="nextLoading">Next</button>
      <button type="submit" ui-questionnaire-submit [disabled]="submitDisabled">Submit</button>
    </ui-questionnaire>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NavigationDirectiveHostComponent {
  readonly items: UiQuestionnaireItemConfig[] = [
    { name: 'first', required: true },
    { name: 'optional' },
    { name: 'last', required: true },
  ]

  active = 'first'
  previousDisabled = false
  skipDisabled = false
  nextDisabled = false
  nextLoading = false
  submitDisabled = false
}

function getButton<T>(
  fixture: ComponentFixture<NavigationDirectiveHostComponent>,
  directive: Type<T>,
): HTMLButtonElement {
  return fixture.debugElement.query(By.directive(directive)).nativeElement as HTMLButtonElement
}

describe('questionnaire navigation directives', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [NavigationDirectiveHostComponent] }).compileComponents()
  })

  describe('UiQuestionnairePrevious', () => {
    it('is a button, exposes its slot, and is disabled on the first enabled item', () => {
      const fixture = TestBed.createComponent(NavigationDirectiveHostComponent)
      fixture.detectChanges()
      const button = getButton(fixture, UiQuestionnairePrevious)

      expect(button.type).toBe('button')
      expect(button.dataset['slot']).toBe('questionnaire-previous')
      expect(button.disabled).toBe(true)
      expect(button.hidden).toBe(true)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.classList).toContain('border-border')
      expect(button.classList).toContain('justify-self-center')
      expect(button.classList).not.toContain('justify-self-start')
      expect(button.classList).toContain('col-start-1')
    })

    it('moves to the previous item when applicable', () => {
      const fixture = TestBed.createComponent(NavigationDirectiveHostComponent)
      fixture.componentInstance.active = 'optional'
      fixture.detectChanges()
      const button = getButton(fixture, UiQuestionnairePrevious)

      expect(button.disabled).toBe(false)
      expect(button.hidden).toBe(false)
      expect(button.getAttribute('aria-disabled')).toBeNull()

      button.click()
      fixture.detectChanges()

      expect(fixture.componentInstance.active).toBe('first')
    })

    it('preserves a consumer disabled state and does not navigate', () => {
      const fixture = TestBed.createComponent(NavigationDirectiveHostComponent)
      fixture.componentInstance.active = 'optional'
      fixture.componentInstance.previousDisabled = true
      fixture.detectChanges()
      const button = getButton(fixture, UiQuestionnairePrevious)

      button.click()
      fixture.detectChanges()

      expect(button.disabled).toBe(true)
      expect(button.hidden).toBe(false)
      expect(fixture.componentInstance.active).toBe('optional')
    })
  })

  describe('UiQuestionnaireSkip', () => {
    it('is a button, exposes its slot, and is disabled for required items', () => {
      const fixture = TestBed.createComponent(NavigationDirectiveHostComponent)
      fixture.detectChanges()
      const button = getButton(fixture, UiQuestionnaireSkip)

      expect(button.type).toBe('button')
      expect(button.dataset['slot']).toBe('questionnaire-skip')
      expect(button.disabled).toBe(true)
      expect(button.hidden).toBe(true)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.classList).toContain('border-border')
      expect(button.classList).toContain('col-start-2')
    })

    it('is enabled for an optional item and skips it', () => {
      const fixture = TestBed.createComponent(NavigationDirectiveHostComponent)
      fixture.componentInstance.active = 'optional'
      fixture.detectChanges()
      const button = getButton(fixture, UiQuestionnaireSkip)

      expect(button.disabled).toBe(false)
      expect(button.hidden).toBe(false)
      expect(button.getAttribute('aria-disabled')).toBeNull()

      button.click()
      fixture.detectChanges()

      expect(fixture.componentInstance.active).toBe('last')
    })

    it('preserves a consumer disabled state and does not skip', () => {
      const fixture = TestBed.createComponent(NavigationDirectiveHostComponent)
      fixture.componentInstance.active = 'optional'
      fixture.componentInstance.skipDisabled = true
      fixture.detectChanges()
      const button = getButton(fixture, UiQuestionnaireSkip)

      button.click()
      fixture.detectChanges()

      expect(button.disabled).toBe(true)
      expect(fixture.componentInstance.active).toBe('optional')
    })
  })

  describe('UiQuestionnaireNext', () => {
    it('is a button, exposes its slot, moves forward, and disables itself on the last item', () => {
      const fixture = TestBed.createComponent(NavigationDirectiveHostComponent)
      fixture.detectChanges()
      const button = getButton(fixture, UiQuestionnaireNext)

      expect(button.type).toBe('button')
      expect(button.dataset['slot']).toBe('questionnaire-next')
      expect(button.disabled).toBe(false)
      expect(button.hidden).toBe(false)
      expect(button.getAttribute('aria-disabled')).toBeNull()
      expect(button.classList).toContain('bg-primary')
      expect(button.classList).toContain('col-start-3')

      button.click()
      fixture.detectChanges()

      expect(fixture.componentInstance.active).toBe('optional')

      fixture.componentInstance.active = 'last'
      fixture.detectChanges()

      expect(button.disabled).toBe(true)
      expect(button.hidden).toBe(true)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.classList).toContain('bg-primary')
      expect(button.classList).toContain('col-start-3')
    })

    it('preserves a consumer disabled state and does not navigate', () => {
      const fixture = TestBed.createComponent(NavigationDirectiveHostComponent)
      fixture.componentInstance.nextDisabled = true
      fixture.detectChanges()
      const button = getButton(fixture, UiQuestionnaireNext)

      button.click()
      fixture.detectChanges()

      expect(button.disabled).toBe(true)
      expect(button.hidden).toBe(false)
      expect(fixture.componentInstance.active).toBe('first')
    })

    it('inherits the shared button loading indicator and disabled behavior', () => {
      const fixture = TestBed.createComponent(NavigationDirectiveHostComponent)
      fixture.componentInstance.nextLoading = true
      fixture.detectChanges()
      const button = getButton(fixture, UiQuestionnaireNext)

      expect(button.disabled).toBe(true)
      expect(button.getAttribute('aria-busy')).toBe('true')
      expect(button.querySelector('ng-icon')).not.toBeNull()
      expect(button.classList).toContain('opacity-50')
    })
  })

  describe('UiQuestionnaireSubmit', () => {
    it('is a submit button, exposes its slot, and is enabled only on the last item', () => {
      const fixture = TestBed.createComponent(NavigationDirectiveHostComponent)
      fixture.detectChanges()
      const button = getButton(fixture, UiQuestionnaireSubmit)

      expect(button.type).toBe('submit')
      expect(button.dataset['slot']).toBe('questionnaire-submit')
      expect(button.disabled).toBe(true)
      expect(button.hidden).toBe(true)
      expect(button.getAttribute('aria-disabled')).toBe('true')

      fixture.componentInstance.active = 'last'
      fixture.detectChanges()

      expect(button.disabled).toBe(false)
      expect(button.hidden).toBe(false)
      expect(button.getAttribute('aria-disabled')).toBeNull()
      expect(button.classList).toContain('bg-primary')
      expect(button.classList).toContain('col-start-3')
    })

    it('preserves a consumer disabled state', () => {
      const fixture = TestBed.createComponent(NavigationDirectiveHostComponent)
      fixture.componentInstance.active = 'last'
      fixture.componentInstance.submitDisabled = true
      fixture.detectChanges()
      const button = getButton(fixture, UiQuestionnaireSubmit)

      expect(button.disabled).toBe(true)
      expect(button.hidden).toBe(false)
      expect(button.getAttribute('aria-disabled')).toBe('true')
    })
  })

  it('shares one base class across the four navigation buttons', async () => {
    const fixture = TestBed.createComponent(NavigationDirectiveHostComponent)
    fixture.detectChanges()

    for (const directive of [
      UiQuestionnairePrevious,
      UiQuestionnaireSkip,
      UiQuestionnaireNext,
      UiQuestionnaireSubmit,
    ] as Type<UiQuestionnaireNavigationButton>[]) {
      expect(fixture.debugElement.query(By.directive(directive)).injector.get(directive)).toBeInstanceOf(
        UiQuestionnaireNavigationButton,
      )
    }
  })
})
