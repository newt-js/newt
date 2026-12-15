import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { inject }                  from '@angular/core'
import { signal }                  from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
// --------------------------------------------------------
import { UiDrawerRef }             from './drawer-ref'
import { UiDrawerImports }         from './drawer.imports'
import { UiDrawerService }         from './drawer.service'

/** Exit animation (450ms) plus a margin, so the overlay is fully disposed. */
const CLOSE_DELAY = 550

const panel = () => document.querySelector('ui-drawer-panel')

@Component({
  imports: [UiDrawerImports],
  template: `
    <button type="button" (click)="open.set(true)">Open</button>

    <ui-drawer
      [(open)]="open"
      [side]="side()"
      [dismissible]="dismissible()"
      [closeOnOutsideClick]="closeOnOutsideClick()"
    >
      <ui-drawer-header>
        <ui-drawer-title>Move goal</ui-drawer-title>
        <ui-drawer-description>Set your daily activity goal.</ui-drawer-description>
      </ui-drawer-header>

      <ui-drawer-footer>
        <button type="button" data-testid="close" uiDrawerClose>Cancel</button>
      </ui-drawer-footer>
    </ui-drawer>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DrawerHostComponent {
  readonly open = signal(false)
  readonly side = signal<'top' | 'right' | 'bottom' | 'left'>('bottom')
  readonly dismissible = signal(true)
  readonly closeOnOutsideClick = signal(true)
}

@Component({
  template: `
    <p data-testid="service-content">Service content</p>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DrawerServiceContentComponent {
  readonly drawerRef = inject(UiDrawerRef, { optional: true })
}

@Component({
  imports: [UiDrawerImports],
  template: `
    <ui-drawer [(open)]="outer">
      <ui-drawer-title>Outer</ui-drawer-title>
    </ui-drawer>

    <ui-drawer [(open)]="inner">
      <ui-drawer-title>Inner</ui-drawer-title>
    </ui-drawer>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DrawerNestedComponent {
  readonly outer = signal(false)
  readonly inner = signal(false)
}

@Component({
  imports: [UiDrawerImports],
  template: `
    <ui-drawer [open]="true" [snapPoints]="snapPoints" [snapPoint]="snapPoints[0]">
      <ui-drawer-header>
        <ui-drawer-title>Open on load</ui-drawer-title>
      </ui-drawer-header>
    </ui-drawer>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DrawerInitiallyOpenComponent {
  readonly snapPoints = ['20rem', 1]
}

describe('UiDrawer', () => {
  let fixture: ComponentFixture<DrawerHostComponent>
  let host: DrawerHostComponent

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DrawerHostComponent] }).compileComponents()

    fixture = TestBed.createComponent(DrawerHostComponent)
    host = fixture.componentInstance
    fixture.detectChanges()
  })

  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach(node => node.remove())
  })

  async function open() {
    host.open.set(true)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  it('stays closed until open turns true', () => {
    expect(panel()).toBeNull()
  })

  it('renders the panel with its content once opened', async () => {
    await open()

    expect(panel()).toBeTruthy()
    expect(panel()?.getAttribute('role')).toBe('dialog')
    expect(panel()?.getAttribute('data-side')).toBe('bottom')
    expect(panel()?.textContent).toContain('Move goal')
  })

  it('opens from the requested edge', async () => {
    host.side.set('right')
    await open()

    expect(panel()?.getAttribute('data-side')).toBe('right')
  })

  it('names the drawer with its title and description', async () => {
    await open()

    const labelledBy = panel()?.getAttribute('aria-labelledby')
    const describedBy = panel()?.getAttribute('aria-describedby')

    expect(labelledBy).toBeTruthy()
    expect(document.getElementById(labelledBy as string)?.textContent).toContain('Move goal')
    expect(describedBy).toBeTruthy()
    expect(document.getElementById(describedBy as string)?.textContent).toContain('Set your daily activity goal.')
  })

  it('closes when a [uiDrawerClose] control is clicked', async () => {
    await open()

    document.querySelector<HTMLButtonElement>('[data-testid="close"]')?.click()
    fixture.detectChanges()

    expect(host.open()).toBe(false)

    await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
    fixture.detectChanges()
    expect(panel()).toBeNull()
  })

  it('ignores dismiss requests when dismissible is false', async () => {
    host.dismissible.set(false)
    await open()

    document.querySelector<HTMLButtonElement>('[data-testid="close"]')?.click()
    fixture.detectChanges()

    expect(host.open()).toBe(true)
    expect(panel()).toBeTruthy()
  })

  it('closes on a mask click only while closeOnOutsideClick is true', async () => {
    await open()
    const backdrop = () => document.querySelector('.cdk-overlay-backdrop') as HTMLElement

    host.closeOnOutsideClick.set(false)
    fixture.detectChanges()
    backdrop().click()
    fixture.detectChanges()
    expect(host.open()).toBe(true)

    host.closeOnOutsideClick.set(true)
    fixture.detectChanges()
    backdrop().click()
    fixture.detectChanges()
    expect(host.open()).toBe(false)
  })

  it('plays the exit animation before removing the overlay', async () => {
    await open()

    host.open.set(false)
    fixture.detectChanges()

    expect(panel()?.getAttribute('data-state')).toBe('closed')

    await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
    fixture.detectChanges()
    expect(panel()).toBeNull()
  })
})

describe('UiDrawer opened on load', () => {
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach(node => node.remove())
  })

  it('opens at its first snap point without waiting for an interaction', async () => {
    await TestBed.configureTestingModule({ imports: [DrawerInitiallyOpenComponent] }).compileComponents()

    const fixture = TestBed.createComponent(DrawerInitiallyOpenComponent)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()

    // 20rem of the test viewport stays visible, the rest is translated away.
    const expected = window.innerHeight - 20 * 16

    expect(panel()).toBeTruthy()
    expect(panel()?.getAttribute('style')).toContain(`translate3d(0, ${expected}px, 0)`)
    expect(panel()?.getAttribute('data-snap-points')).toBe('')
  })
})

describe('UiDrawer stacking', () => {
  let fixture: ComponentFixture<DrawerNestedComponent>
  let host: DrawerNestedComponent

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DrawerNestedComponent] }).compileComponents()

    fixture = TestBed.createComponent(DrawerNestedComponent)
    host = fixture.componentInstance
    fixture.detectChanges()
  })

  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach(node => node.remove())
  })

  async function settle() {
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  it('marks the drawer underneath as stacked and shrinks it', async () => {
    host.outer.set(true)
    await settle()

    const [outer] = [...document.querySelectorAll('ui-drawer-panel')]
    expect(outer.getAttribute('data-nested-open')).toBeNull()

    host.inner.set(true)
    await settle()

    const panels = [...document.querySelectorAll('ui-drawer-panel')]
    expect(panels).toHaveLength(2)
    expect(panels[0].getAttribute('data-nested-open')).toBe('')
    expect(panels[0].getAttribute('style')).toContain('scale(0.95)')
    expect(panels[1].getAttribute('data-nested-open')).toBeNull()
  })

  it('leaves the second mask see-through so the two do not compound', async () => {
    host.outer.set(true)
    await settle()
    host.inner.set(true)
    await settle()

    const backdrops = [...document.querySelectorAll('.cdk-overlay-backdrop')]
    expect(backdrops).toHaveLength(2)
    expect(backdrops[0].classList.contains('bg-black/10')).toBe(true)
    expect(backdrops[1].classList.contains('bg-transparent')).toBe(true)
  })
})

describe('UiDrawerService', () => {
  let fixture: ComponentFixture<DrawerHostComponent>
  let service: UiDrawerService

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DrawerHostComponent] }).compileComponents()

    fixture = TestBed.createComponent(DrawerHostComponent)
    service = TestBed.inject(UiDrawerService)
    fixture.detectChanges()
  })

  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach(node => node.remove())
  })

  async function create(config: Parameters<UiDrawerService['create']>[0]) {
    const ref = service.create(config)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
    return ref
  }

  it('renders title, description and string content', async () => {
    await create({ title: 'Move goal', description: 'Set your goal.', content: 'Plain content' })

    expect(document.querySelector('[data-testid="ui-title"]')?.textContent).toContain('Move goal')
    expect(document.querySelector('[data-testid="ui-description"]')?.textContent).toContain('Set your goal.')
    expect(document.querySelector('[data-testid="ui-content"]')?.textContent).toContain('Plain content')
  })

  it('exposes the projected component instance on the ref', async () => {
    const ref = await create({ title: 'Component content', content: DrawerServiceContentComponent })

    expect(document.querySelector('[data-testid="service-content"]')).toBeTruthy()
    expect(ref.componentInstance()).toBeInstanceOf(DrawerServiceContentComponent)
  })

  it('closes with a result and disposes the overlay', async () => {
    const ref = await create({ title: 'Closing', content: 'Bye' })

    ref.close('saved')
    fixture.detectChanges()

    expect(ref.isClosing()).toBe(true)
    expect(ref.result()).toBe('saved')

    await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
    expect(panel()).toBeNull()
  })

  it('hides the footer when asked', async () => {
    await create({ title: 'No footer', content: 'Body', hideFooter: true })

    expect(document.querySelector('[data-testid="ui-ok-button"]')).toBeNull()
    expect(document.querySelector('[data-testid="ui-cancel-button"]')).toBeNull()
  })
})
