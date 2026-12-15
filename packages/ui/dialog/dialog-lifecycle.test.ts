import { isPlatformBrowser }       from '@angular/common'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { PLATFORM_ID }             from '@angular/core'
import { inject }                  from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { UiButton }                from '@newt-js/ui/button'
// --------------------------------------------------------
import { UiDialogImports }         from './dialog.imports'
import { UiDialogService }         from './dialog.service'

@Component({
  imports: [UiDialogImports, UiButton],
  template: `
    <button type="button" ui-button variant="outline" (click)="openDialog()">Open dialog</button>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DialogTestHostComponent {
  private dialogService = inject(UiDialogService)

  openDialog() {
    this.dialogService.create({
      title: 'Test Dialog',
      description: `This is a test dialog.`,
      content: 'Teste',
    })
  }
}

describe('UiDialog', () => {
  let component: DialogTestHostComponent
  let fixture: ComponentFixture<DialogTestHostComponent>
  let platformId: object

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DialogTestHostComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(DialogTestHostComponent)
    component = fixture.componentInstance
    platformId = TestBed.inject(PLATFORM_ID)
    fixture.detectChanges()
  })

  function openDialog() {
    const button = fixture.nativeElement.querySelector('button')
    button.click()
    fixture.detectChanges()
  }

  describe('[onOkClick]', () => {
    it('should create a dialog when the button is clicked', () => {
      openDialog()

      const dialogElement = document.querySelector('ui-dialog-panel')
      if (isPlatformBrowser(platformId)) {
        expect(dialogElement).toBeTruthy()
      } else {
        expect(dialogElement).toBeNull()
      }
    })

    it('should display the dialog title, description and content', () => {
      openDialog()

      const dialogElement = document.querySelector('ui-dialog-panel')

      if (isPlatformBrowser(platformId)) {
        expect(dialogElement).toBeTruthy()

        const titleElement = dialogElement?.querySelector('[data-testid="ui-title"]')
        expect(titleElement).toBeTruthy()
        expect(titleElement?.textContent).toContain('Test Dialog')

        const descriptionElement = dialogElement?.querySelector('[data-testid="ui-description"]')
        expect(descriptionElement).toBeTruthy()
        expect(descriptionElement?.textContent).toContain('This is a test dialog.')

        const contentElement = dialogElement?.querySelector('[data-testid="ui-content"]')
        expect(contentElement).toBeTruthy()
        expect(contentElement?.textContent).toContain('Teste')
      } else {
        expect(dialogElement).toBeNull()
      }
    })

    it('should close the dialog when the cancel button is clicked', async () => {
      openDialog()

      const dialogElement = document.querySelector('ui-dialog-panel')

      if (isPlatformBrowser(platformId)) {
        expect(dialogElement).toBeTruthy()

        const cancelButton = dialogElement?.querySelector<HTMLButtonElement>('[data-testid="ui-cancel-button"]')
        expect(cancelButton).toBeTruthy()
        cancelButton?.click()
        fixture.detectChanges()

        await new Promise(resolve => setTimeout(resolve, 200))
        fixture.detectChanges()

        expect(document.querySelector('ui-dialog-panel')).toBeNull()
      } else {
        expect(dialogElement).toBeNull()
      }
    })

    it('should close the dialog when the ok button is clicked', async () => {
      openDialog()

      const dialogElement = document.querySelector('ui-dialog-panel')

      if (isPlatformBrowser(platformId)) {
        expect(dialogElement).toBeTruthy()

        const okButton = dialogElement?.querySelector<HTMLButtonElement>('[data-testid="ui-ok-button"]')
        expect(okButton).toBeTruthy()
        okButton?.click()
        fixture.detectChanges()

        // Lets the exit transition finish.
        await new Promise(resolve => setTimeout(resolve, 200))
        fixture.detectChanges()

        expect(document.querySelector('ui-dialog-panel')).toBeNull()
      } else {
        expect(dialogElement).toBeNull()
      }
    })
  })

  it('should close the dialog when the x button is clicked', async () => {
    openDialog()

    const dialogElement = document.querySelector('ui-dialog-panel')

    if (isPlatformBrowser(platformId)) {
      expect(dialogElement).toBeTruthy()

      const closeButton = dialogElement?.querySelector<HTMLButtonElement>('[data-testid="ui-close-header-button"]')
      expect(closeButton).toBeTruthy()
      closeButton?.click()
      fixture.detectChanges()

      await new Promise(resolve => setTimeout(resolve, 200))
      fixture.detectChanges()

      expect(document.querySelector('ui-dialog-panel')).toBeNull()
    } else {
      expect(dialogElement).toBeNull()
    }
  })

  describe('[Animation States]', () => {
    it('should start with "close" state and transition to "open"', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      openDialog()

      await new Promise(resolve => setTimeout(resolve, 50))
      fixture.detectChanges()

      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
    })

    it('should handle closing animation gracefully', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      openDialog()

      await new Promise(resolve => setTimeout(resolve, 50))
      fixture.detectChanges()

      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()

      const closeButton = dialogElement?.querySelector<HTMLButtonElement>('[data-testid="ui-close-header-button"]')
      closeButton?.click()
      fixture.detectChanges()

      await new Promise(resolve => setTimeout(resolve, 200))
      fixture.detectChanges()

      expect(document.querySelector('ui-dialog-panel')).toBeNull()
    })

    it('should prevent multiple close() calls from queuing duplicate disposals', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      openDialog()

      await new Promise(resolve => setTimeout(resolve, 50))
      fixture.detectChanges()

      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()

      const closeButton = dialogElement?.querySelector<HTMLButtonElement>('[data-testid="ui-close-header-button"]')

      closeButton?.click()
      closeButton?.click()
      closeButton?.click()
      fixture.detectChanges()

      await new Promise(resolve => setTimeout(resolve, 200))
      fixture.detectChanges()

      expect(document.querySelector('ui-dialog-panel')).toBeNull()
    })
  })

  describe('[a11y]', () => {
    it('should expose role=dialog and aria-modal on the host', () => {
      openDialog()

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const dialog = document.querySelector('ui-dialog-panel') as HTMLElement
      expect(dialog).toBeTruthy()
      expect(dialog.getAttribute('role')).toBe('dialog')
      expect(dialog.getAttribute('aria-modal')).toBe('true')
    })

    it('should link aria-labelledby to the title and aria-describedby to the description', () => {
      openDialog()

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const dialog = document.querySelector('ui-dialog-panel') as HTMLElement
      const labelledBy = dialog.getAttribute('aria-labelledby')
      const describedBy = dialog.getAttribute('aria-describedby')

      expect(labelledBy).toBeTruthy()
      expect(describedBy).toBeTruthy()
      expect(document.getElementById(labelledBy!)?.textContent).toContain('Test Dialog')
      expect(document.getElementById(describedBy!)?.textContent).toContain('This is a test dialog.')
    })

    it('should restore focus to the trigger button after close', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      const trigger = fixture.nativeElement.querySelector('button') as HTMLButtonElement
      trigger.focus()
      expect(document.activeElement).toBe(trigger)

      trigger.click()
      fixture.detectChanges()
      await new Promise(resolve => setTimeout(resolve, 50))

      const dialog = document.querySelector('ui-dialog-panel')
      expect(dialog).toBeTruthy()

      const cancelBtn = dialog?.querySelector<HTMLButtonElement>('[data-testid="ui-cancel-button"]')
      cancelBtn?.click()
      fixture.detectChanges()
      await new Promise(resolve => setTimeout(resolve, 200))

      expect(document.querySelector('ui-dialog-panel')).toBeNull()
      expect(document.activeElement).toBe(trigger)
    })
  })

  describe('[stack management]', () => {
    it('should only close the topmost dialog when Escape is pressed', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      const dialogService = TestBed.inject(UiDialogService)
      const first = dialogService.create({ title: 'First', content: 'one' })
      const second = dialogService.create({ title: 'Second', content: 'two' })
      await new Promise(resolve => setTimeout(resolve, 50))

      let dialogs = document.querySelectorAll('ui-dialog-panel')
      expect(dialogs.length).toBe(2)

      const topOverlay = dialogs[1].closest('.cdk-overlay-pane') as HTMLElement
      topOverlay.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await new Promise(resolve => setTimeout(resolve, 200))

      dialogs = document.querySelectorAll('ui-dialog-panel')
      expect(dialogs.length).toBe(1)
      expect(second.isClosing()).toBe(true)
      expect(first.isClosing()).toBe(false)
      expect(dialogs[0].querySelector('[data-testid="ui-title"]')?.textContent).toContain('First')

      first.close()
      await new Promise(resolve => setTimeout(resolve, 200))
    })
  })

  describe('[signals]', () => {
    it('should reflect close state and result in isClosing/result signals', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      const dialogService = TestBed.inject(UiDialogService)
      const ref = dialogService.create<unknown, unknown>({ title: 'Signal test', content: 'x' })

      expect(ref.isClosing()).toBe(false)
      expect(ref.result()).toBeUndefined()

      ref.close('done')

      expect(ref.isClosing()).toBe(true)
      expect(ref.result()).toBe('done')

      await new Promise(resolve => setTimeout(resolve, 200))
      expect(document.querySelector('ui-dialog-panel')).toBeNull()
    })
  })

  describe('[duration]', () => {
    it('should propagate duration to the --ui-dialog-duration CSS custom property', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      const dialogService = TestBed.inject(UiDialogService)
      dialogService.create<unknown, unknown>({ title: 'Duration', content: 'x', duration: 250 })
      await new Promise(resolve => setTimeout(resolve, 50))

      const dialog = document.querySelector('ui-dialog-panel') as HTMLElement
      expect(dialog.style.getPropertyValue('--ui-dialog-duration')).toBe('250ms')

      dialog.querySelector<HTMLButtonElement>('[data-testid="ui-cancel-button"]')?.click()
      await new Promise(resolve => setTimeout(resolve, 300))
    })
  })
})
