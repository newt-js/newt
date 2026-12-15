import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { TemplateRef }        from '@angular/core'
import { inject }                  from '@angular/core'
import { viewChild }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
// --------------------------------------------------------
import { UiDrawerRef }             from './drawer-ref'
import { UiDrawerImports }         from './drawer.imports'
import { UiDrawerService }         from './drawer.service'
import { injectDrawerData }        from './drawer.service'

/** Exit animation (450ms) plus a margin, so the overlay is fully disposed. */
const CLOSE_DELAY = 550
const panel = () => document.querySelector('ui-drawer-panel')
const backdrop = () => document.querySelector<HTMLElement>('.cdk-overlay-backdrop')

/** The CDK keyboard dispatcher listens on `body`, so that is where the key has to land. */
const pressEscape = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

@Component({
  imports: [UiDrawerImports],
  template: `
    <ng-template #tpl let-ref="drawerRef">
      <p data-testid="tpl">from template</p>
      <button type="button" data-testid="tpl-close" (click)="ref.close('tpl-result')">Close</button>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class HostComponent {
  readonly tpl = viewChild.required<TemplateRef<void>>('tpl')
}

@Component({
  template: `
    <p data-testid="data">{{ data.label }}</p>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DataContentComponent {
  readonly data = injectDrawerData<{ label: string }>()
  readonly ref = inject(UiDrawerRef)
}

describe('UiDrawerService behaviour', () => {
  let fixture: ComponentFixture<HostComponent>
  let service: UiDrawerService

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents()
    fixture = TestBed.createComponent(HostComponent)
    service = TestBed.inject(UiDrawerService)
    fixture.detectChanges()
  })

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach(n => n.remove()))

  async function create(config: Parameters<UiDrawerService['create']>[0]) {
    const ref = service.create(config)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
    return ref
  }

  it('renders a TemplateRef and exposes drawerRef in its context', async () => {
    const ref = await create({ title: 'T', content: fixture.componentInstance.tpl() })
    expect(document.querySelector('[data-testid="tpl"]')).toBeTruthy()

    document.querySelector<HTMLButtonElement>('[data-testid="tpl-close"]')?.click()
    expect(ref.result()).toBe('tpl-result')
  })

  it('injects data into component content', async () => {
    const ref = await create({ title: 'T', content: DataContentComponent, data: { label: 'hello' } })
    expect(document.querySelector('[data-testid="data"]')?.textContent).toContain('hello')
    expect((ref.componentInstance() as DataContentComponent).ref).toBeInstanceOf(UiDrawerRef)
  })

  it('keeps the drawer open when onOk returns false', async () => {
    const ref = await create({ title: 'T', content: 'x', onOk: () => false })
    document.querySelector<HTMLButtonElement>('[data-testid="ui-ok-button"]')?.click()
    fixture.detectChanges()
    expect(ref.isClosing()).toBe(false)
    expect(panel()).toBeTruthy()
  })

  it('closes on mask click, and not when closeOnOutsideClick is false', async () => {
    const a = await create({ title: 'A', content: 'x' })
    backdrop()?.click()
    fixture.detectChanges()
    expect(a.isClosing()).toBe(true)
    await new Promise(r => setTimeout(r, CLOSE_DELAY))

    const b = await create({ title: 'B', content: 'x', closeOnOutsideClick: false })
    backdrop()?.click()
    fixture.detectChanges()
    expect(b.isClosing()).toBe(false)
  })

  it('does not dismiss a non-modal drawer on an outside press', async () => {
    const ref = await create({ title: 'NM', content: 'x', mask: false })
    expect(backdrop()).toBeNull()

    document.body.click()
    fixture.detectChanges()
    expect(ref.isClosing()).toBe(false)
    expect(panel()).toBeTruthy()
  })

  it('closes on Escape, and not when dismissible is false', async () => {
    const a = await create({ title: 'A', content: 'x' })
    pressEscape()
    fixture.detectChanges()
    expect(a.isClosing()).toBe(true)
    await new Promise(r => setTimeout(r, CLOSE_DELAY))

    const b = await create({ title: 'B', content: 'x', dismissible: false })
    pressEscape()
    fixture.detectChanges()
    expect(b.isClosing()).toBe(false)
  })
})
