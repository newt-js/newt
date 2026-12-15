import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { signal }                  from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
// --------------------------------------------------------
import { UiAlertDialogImports }    from './alert-dialog.imports'

/** Exit transition (100ms) plus a margin, so the overlay is fully disposed. */
const CLOSE_DELAY = 200

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const panel = () => document.querySelector('ui-alert-dialog-panel')

@Component({
  imports: [UiAlertDialogImports],
  template: `
    <ui-alert-dialog [(visible)]="visible" [size]="size()" [maskClosable]="maskClosable()">
      <ui-alert-dialog-header>
        <ui-alert-dialog-media data-testid="media">!</ui-alert-dialog-media>
        <ui-alert-dialog-title>Delete chat?</ui-alert-dialog-title>
        <ui-alert-dialog-description>This cannot be undone.</ui-alert-dialog-description>
      </ui-alert-dialog-header>
      <ui-alert-dialog-footer>
        <button type="button" data-testid="cancel" ui-alert-dialog-close>Cancel</button>
        <button type="button" data-testid="confirm" (click)="confirm()">Delete</button>
      </ui-alert-dialog-footer>
    </ui-alert-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class AlertDialogHostComponent {
  readonly visible = signal(false)
  readonly size = signal<'default' | 'sm'>('default')
  readonly maskClosable = signal(false)
  confirmed = 0

  confirm() {
    this.confirmed++
    this.visible.set(false)
  }
}

describe('UiAlertDialog', () => {
  let fixture: ComponentFixture<AlertDialogHostComponent>
  let host: AlertDialogHostComponent

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AlertDialogHostComponent] }).compileComponents()
    fixture = TestBed.createComponent(AlertDialogHostComponent)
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

  it('renders an alertdialog panel with the media, title and description', async () => {
    await open()

    expect(panel()?.getAttribute('role')).toBe('alertdialog')
    expect(panel()?.getAttribute('aria-modal')).toBe('true')
    expect(panel()?.getAttribute('data-size')).toBe('default')
    expect(panel()?.querySelector('[data-slot="alert-dialog-media"]')).toBeTruthy()

    const title = panel()?.querySelector('[data-slot="alert-dialog-title"]')
    const description = panel()?.querySelector('[data-slot="alert-dialog-description"]')
    expect(panel()?.getAttribute('aria-labelledby')).toBe(title?.getAttribute('id'))
    expect(panel()?.getAttribute('aria-describedby')).toBe(description?.getAttribute('id'))
  })

  it('reflects size on the panel', async () => {
    host.size.set('sm')
    await open()

    expect(panel()?.getAttribute('data-size')).toBe('sm')
  })

  it('closes from a [ui-alert-dialog-close] control and disposes after the transition', async () => {
    await open()

    panel()?.querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click()
    // No whenStable here: it would wait for the dispose timer and skip the transition state.
    fixture.detectChanges()

    expect(host.visible()).toBe(false)
    expect(panel()?.getAttribute('data-state')).toBe('closed')

    await wait(CLOSE_DELAY)
    expect(panel()).toBeNull()
  })

  it('lets an action button close it through visible', async () => {
    await open()

    panel()?.querySelector<HTMLButtonElement>('[data-testid="confirm"]')!.click()
    await settle()

    expect(host.confirmed).toBe(1)
    expect(host.visible()).toBe(false)
  })

  it('ignores mask clicks by default and honours maskClosable', async () => {
    await open()
    const backdrop = () => document.querySelector('.cdk-overlay-backdrop') as HTMLElement

    backdrop().click()
    await settle()
    expect(host.visible()).toBe(true)

    host.maskClosable.set(true)
    await settle()
    backdrop().click()
    await settle()
    expect(host.visible()).toBe(false)
  })
})
