import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
// --------------------------------------------------------
import { UiNavigationMenu }        from './navigation-menu'
import { UiNavigationMenuTrigger } from './navigation-menu-trigger'
import { UiNavigationMenuImports } from './navigation-menu.imports'
import { UiNavigationMenuService } from './navigation-menu.service'

@Component({
  imports: [UiNavigationMenuImports],
  template: `
    <ui-navigation-menu [viewport]="viewport" [align]="align" [hoverDelay]="hoverDelay">
      <ul ui-navigation-menu-list>
        <li ui-navigation-menu-item>
          <button type="button" ui-navigation-menu-trigger [navigationMenuTriggerFor]="first">First</button>

          <ng-template #first>
            <div ui-navigation-menu-content data-testid="first-content">
              <a ui-navigation-menu-link href="#">First link</a>
            </div>
          </ng-template>
        </li>
        <li ui-navigation-menu-item>
          <button type="button" ui-navigation-menu-trigger [navigationMenuTriggerFor]="second">Second</button>

          <ng-template #second>
            <div ui-navigation-menu-content data-testid="second-content">
              <a ui-navigation-menu-link href="#">Second link</a>
            </div>
          </ng-template>
        </li>
        <li ui-navigation-menu-item>
          <a ui-navigation-menu-link href="#" data-testid="bare-link">Docs</a>
        </li>
      </ul>

      <ui-navigation-menu-indicator />
    </ui-navigation-menu>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestComponent {
  viewport = true
  align: 'start' | 'center' | 'end' = 'start'
  hoverDelay = 100
}

describe('UiNavigationMenu', () => {
  let component: TestComponent
  let fixture: ComponentFixture<TestComponent>
  let root: HTMLElement
  let service: UiNavigationMenuService
  let triggers: UiNavigationMenuTrigger[]

  beforeEach(async () => {
    // No MENU_STACK provider on purpose: the root must supply it.
    await TestBed.configureTestingModule({
      imports: [TestComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(TestComponent)
    component = fixture.componentInstance
    fixture.detectChanges()

    const rootDebugElement = fixture.debugElement.query(By.directive(UiNavigationMenu))
    root = rootDebugElement.nativeElement
    service = rootDebugElement.injector.get(UiNavigationMenuService)
    triggers = fixture.debugElement
      .queryAll(By.directive(UiNavigationMenuTrigger))
      .map(debugElement => debugElement.injector.get(UiNavigationMenuTrigger))
  })

  // The shared viewport renders in an overlay, outside the fixture.
  function viewportContent(testId: string): Element | null {
    return document.querySelector(`.cdk-overlay-container [data-testid="${testId}"]`)
  }

  it('should create', () => {
    expect(root).toBeTruthy()
    expect(triggers.length).toBe(2)
  })

  it('should expose the viewport mode through data-viewport', () => {
    expect(root.getAttribute('data-viewport')).toBe('true')

    component.viewport = false
    fixture.detectChanges()

    expect(root.getAttribute('data-viewport')).toBe('false')
  })

  it('should render the shared viewport only while viewport is on', () => {
    expect(root.querySelector('ui-navigation-menu-viewport')).not.toBeNull()

    component.viewport = false
    fixture.detectChanges()

    expect(root.querySelector('ui-navigation-menu-viewport')).toBeNull()
  })

  it('should push its inputs into the scoped service', () => {
    component.hoverDelay = 250
    fixture.detectChanges()

    expect(service.viewport()).toBe(true)
    expect(service.hoverDelay()).toBe(250)
    expect(service.rootElement()).toBe(root)
  })

  it('should keep the CDK trigger inert in viewport mode', () => {
    expect(triggers[0]['cdkTrigger'].menuTemplateRef).toBeNull()

    component.viewport = false
    fixture.detectChanges()

    expect(triggers[0]['cdkTrigger'].menuTemplateRef).toBe(triggers[0].navigationMenuTriggerFor())
  })

  it('should give each trigger a sequential index', () => {
    expect(triggers[0]['index']).toBe(0)
    expect(triggers[1]['index']).toBe(1)
  })

  it('should render the active template inside the shared viewport', () => {
    triggers[0].open()
    fixture.detectChanges()

    expect(service.isActive(0)).toBe(true)
    expect(viewportContent('first-content')).not.toBeNull()
    expect(viewportContent('second-content')).toBeNull()
  })

  it('should morph to the next trigger instead of closing', () => {
    triggers[0].open()
    fixture.detectChanges()

    triggers[1].open()
    fixture.detectChanges()

    expect(service.isOpen()).toBe(true)
    expect(service.isActive(1)).toBe(true)
    expect(viewportContent('second-content')).not.toBeNull()
  })

  it('should keep a menu opened by hover open when the pointer then clicks the trigger', () => {
    const button = fixture.debugElement.queryAll(By.directive(UiNavigationMenuTrigger))[0].nativeElement

    button.dispatchEvent(new MouseEvent('mouseenter'))
    fixture.detectChanges()
    expect(service.isActive(0)).toBe(true)

    button.click()
    fixture.detectChanges()
    expect(service.isActive(0)).toBe(true)

    // The next click is a plain toggle again.
    button.click()
    fixture.detectChanges()
    expect(service.isActive(0)).toBe(false)
  })

  it('should derive the slide direction from the trigger order', () => {
    triggers[0].open()
    fixture.detectChanges()
    expect(service.motion()).toBeNull()

    triggers[1].open()
    fixture.detectChanges()
    expect(service.motion()).toBe('from-end')

    triggers[0].open()
    fixture.detectChanges()
    expect(service.motion()).toBe('from-start')
  })

  it('should publish data-motion on the active content', () => {
    triggers[0].open()
    fixture.detectChanges()
    triggers[1].open()
    fixture.detectChanges()

    const content = viewportContent('second-content')

    expect(content?.getAttribute('data-motion')).toBe('from-end')
  })

  // `whenStable`, because the chevron is created in `afterNextRender`: see the trigger's `ngOnInit`.
  it('should render the built-in chevron inside a root', async () => {
    await fixture.whenStable()
    // The first pass creates the icon, this one renders its svg.
    fixture.detectChanges()

    const triggerElement = fixture.debugElement.query(By.directive(UiNavigationMenuTrigger)).nativeElement
    const icon = triggerElement.querySelector('ng-icon')

    expect(icon).not.toBeNull()
    // The svg, not the host: an unresolved icon still renders an empty <ng-icon>.
    expect(icon?.querySelector('svg')).not.toBeNull()
    expect(icon?.className).toContain('rotate-180')
  })

  it('should only give links the menuitem role inside a menu', () => {
    triggers[0].open()
    fixture.detectChanges()

    expect(viewportContent('first-content')?.querySelector('[ui-navigation-menu-link]')?.getAttribute('role')).toBe(
      'menuitem',
    )

    expect(root.querySelector('[data-testid="bare-link"]')?.getAttribute('role')).toBeNull()
  })

  it('should support a link declared straight on an item, with no content above it', () => {
    const links = fixture.nativeElement.querySelectorAll('[ui-navigation-menu-link]')

    // The link pulls in CdkMenuItem, which needs the MENU_STACK the root provides.
    expect(links.length).toBeGreaterThan(0)
    expect(fixture.nativeElement.querySelector('[data-testid="bare-link"]')).not.toBeNull()
  })

  it('should mark the active trigger with data-state', () => {
    const triggerElement = fixture.debugElement.query(By.directive(UiNavigationMenuTrigger)).nativeElement

    expect(triggerElement.getAttribute('data-state')).toBe('closed')

    triggers[0].open()
    fixture.detectChanges()

    expect(triggerElement.getAttribute('data-state')).toBe('open')
    expect(triggerElement.getAttribute('aria-expanded')).toBe('true')
  })

  it('should close on Escape', () => {
    triggers[0].open()
    fixture.detectChanges()

    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    fixture.detectChanges()

    expect(service.isOpen()).toBe(false)
  })

  it('should schedule the close when the pointer leaves the whole bar', done => {
    component.hoverDelay = 20
    fixture.detectChanges()

    triggers[0].open()
    fixture.detectChanges()

    root.dispatchEvent(new MouseEvent('mouseleave'))

    setTimeout(() => {
      expect(service.isOpen()).toBe(false)
      done()
    }, 40)
  })

  it('should cancel a scheduled close when the pointer comes back', done => {
    component.hoverDelay = 20
    fixture.detectChanges()

    triggers[0].open()
    fixture.detectChanges()

    root.dispatchEvent(new MouseEvent('mouseleave'))
    root.dispatchEvent(new MouseEvent('mouseenter'))

    setTimeout(() => {
      expect(service.isOpen()).toBe(true)
      done()
    }, 40)
  })
})
