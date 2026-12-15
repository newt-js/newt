import { Directionality }          from '@angular/cdk/bidi'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { signal }                  from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { Subject }                 from 'rxjs'
// --------------------------------------------------------
import type { UiSheetSide }        from './sheet-panel'
import { UiSheetImports }          from './sheet.imports'

/** Exit transition (200ms) plus a margin, so the overlay is fully disposed. */
const CLOSE_DELAY = 300

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const panel = () => document.querySelector('ui-sheet-panel')

@Component({
  imports: [UiSheetImports],
  template: `
    <button type="button" data-testid="open" (click)="visible.set(true)">Open</button>
    <ui-sheet [(visible)]="visible" [side]="side()" [closable]="closable()">
      <ui-sheet-header>
        <ui-sheet-title>Edit profile</ui-sheet-title>
        <ui-sheet-description>Make changes to your profile here.</ui-sheet-description>
      </ui-sheet-header>
      <p data-testid="content">Content</p>
      <ui-sheet-footer>
        <button type="button" data-testid="close" ui-sheet-close>Close</button>
      </ui-sheet-footer>
    </ui-sheet>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SheetHostComponent {
  readonly visible = signal(false)
  readonly side = signal<UiSheetSide>('right')
  readonly closable = signal(true)
}

describe('UiSheet', () => {
  let fixture: ComponentFixture<SheetHostComponent>
  let host: SheetHostComponent

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SheetHostComponent] }).compileComponents()
    fixture = TestBed.createComponent(SheetHostComponent)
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

  async function open() {
    host.visible.set(true)
    await settle()
  }

  it('stays closed until visible turns true', () => {
    expect(panel()).toBeNull()
  })

  it('renders the panel with its content once opened', async () => {
    await open()

    expect(panel()).toBeTruthy()
    expect(panel()?.getAttribute('role')).toBe('dialog')
    expect(panel()?.getAttribute('data-side')).toBe('right')
    expect(panel()?.querySelector('[data-testid="content"]')).toBeTruthy()
  })

  it('opens from the requested side', async () => {
    host.side.set('left')
    await open()

    expect(panel()?.getAttribute('data-side')).toBe('left')
  })

  it('names the sheet with its title and description', async () => {
    await open()

    const title = panel()?.querySelector('[data-slot="sheet-title"]')
    const description = panel()?.querySelector('[data-slot="sheet-description"]')

    expect(title?.getAttribute('id')).toBeTruthy()
    expect(panel()?.getAttribute('aria-labelledby')).toBe(title?.getAttribute('id'))
    expect(panel()?.getAttribute('aria-describedby')).toBe(description?.getAttribute('id'))
  })

  it('renders the corner close button unless closable is false', async () => {
    await open()
    expect(panel()?.querySelector('[data-testid="ui-close-header-button"]')).toBeTruthy()

    host.closable.set(false)
    await settle()
    expect(panel()?.querySelector('[data-testid="ui-close-header-button"]')).toBeNull()
  })

  it('closes from a [ui-sheet-close] control and disposes after the transition', async () => {
    await open()

    panel()?.querySelector<HTMLButtonElement>('[data-testid="close"]')!.click()
    // No whenStable here: it would wait for the dispose timer and skip the transition state.
    fixture.detectChanges()

    expect(host.visible()).toBe(false)
    expect(panel()?.getAttribute('data-state')).toBe('closed')

    await wait(CLOSE_DELAY)
    expect(panel()).toBeNull()
  })

  it('closes on Escape', async () => {
    await open()

    panel()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await settle()

    expect(host.visible()).toBe(false)
  })
})

describe('UiSheet direction', () => {
  const change = new Subject<'ltr' | 'rtl'>()
  let direction: 'ltr' | 'rtl'

  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach(node => node.remove())
  })

  async function openIn(initial: 'ltr' | 'rtl') {
    direction = initial
    await TestBed.configureTestingModule({
      imports: [SheetHostComponent],
      providers: [
        {
          provide: Directionality,
          useValue: {
            get value() {
              return direction
            },
            change,
          },
        },
      ],
    }).compileComponents()
    const fixture = TestBed.createComponent(SheetHostComponent)
    fixture.detectChanges()
    fixture.componentInstance.visible.set(true)
    fixture.detectChanges()
    await fixture.whenStable()
    return fixture
  }

  it('opens the overlay with the direction of where the sheet is declared', async () => {
    await openIn('rtl')

    expect(document.querySelector('.cdk-overlay-container [dir="rtl"]')).not.toBeNull()
    expect(document.querySelector('.cdk-overlay-container [dir="ltr"]')).toBeNull()
  })

  it('updates an open sheet in place when the direction changes', async () => {
    await openIn('rtl')

    direction = 'ltr'
    change.next('ltr')

    expect(document.querySelector('.cdk-overlay-container [dir="ltr"]')).not.toBeNull()
    expect(document.querySelector('.cdk-overlay-container [dir="rtl"]')).toBeNull()
    expect(panel()).toBeTruthy()
  })
})
