import { isPlatformBrowser }       from '@angular/common'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { PLATFORM_ID }             from '@angular/core'
import { inject }                  from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { UiButton }                from '@newt-js/ui/button'
import { lucideCheck }             from '@ng-icons/lucide'
import { lucideX }                 from '@ng-icons/lucide'
// --------------------------------------------------------
import { UiDialogOptions }         from './dialog-container'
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
      description: 'This is a test dialog.',
      content: 'Test content',
    })
  }
}

@Component({
  imports: [UiDialogImports, UiButton],
  template: `
    <button type="button" ui-button variant="outline" (click)="openDialogWithIcons()">Open dialog with icons</button>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DialogWithIconsTestHostComponent {
  private dialogService = inject(UiDialogService)

  openDialogWithIcons() {
    this.dialogService.create({
      title: 'Confirm Action',
      description: 'Are you sure?',
      content: 'This action cannot be undone.',
      okText: 'Confirm',
      okIcon: lucideCheck,
      cancelText: 'Go Back',
      cancelIcon: lucideX,
    })
  }
}

@Component({
  imports: [UiDialogImports, UiButton],
  template: `
    <button type="button" ui-button variant="outline" (click)="openDialogNoFooter()">Open dialog</button>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DialogNoFooterTestHostComponent {
  private dialogService = inject(UiDialogService)

  openDialogNoFooter() {
    this.dialogService.create({
      title: 'No Footer Dialog',
      content: 'Content without footer',
      hideFooter: true,
    })
  }
}

describe('UiDialog', () => {
  let platformId: object

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DialogTestHostComponent, DialogWithIconsTestHostComponent, DialogNoFooterTestHostComponent],
    }).compileComponents()

    platformId = TestBed.inject(PLATFORM_ID)
  })

  afterEach(() => {
    const overlays = document.querySelectorAll('.cdk-overlay-container')
    overlays.forEach(overlay => overlay.remove())
  })

  describe('basic dialog', () => {
    let fixture: ComponentFixture<DialogTestHostComponent>

    beforeEach(() => {
      fixture = TestBed.createComponent(DialogTestHostComponent)
      fixture.detectChanges()
    })

    function openDialog() {
      const button = fixture.nativeElement.querySelector('button')
      button.click()
      fixture.detectChanges()
    }

    it('creates dialog with title, description and content', () => {
      openDialog()

      if (isPlatformBrowser(platformId)) {
        const dialogElement = document.querySelector('ui-dialog-panel')
        expect(dialogElement).toBeTruthy()

        const titleElement = dialogElement?.querySelector('[data-testid="ui-title"]')
        expect(titleElement?.textContent).toContain('Test Dialog')

        const descriptionElement = dialogElement?.querySelector('[data-testid="ui-description"]')
        expect(descriptionElement?.textContent).toContain('This is a test dialog.')

        const contentElement = dialogElement?.querySelector('[data-testid="ui-content"]')
        expect(contentElement?.textContent).toContain('Test content')
      }
    })

    it('displays close button by default', () => {
      openDialog()

      if (isPlatformBrowser(platformId)) {
        const dialogElement = document.querySelector('ui-dialog-panel')
        const closeButton = dialogElement?.querySelector('[data-testid="ui-close-header-button"]')
        expect(closeButton).toBeTruthy()
      }
    })

    it('closes dialog when close button is clicked', async () => {
      openDialog()

      if (isPlatformBrowser(platformId)) {
        const dialogElement = document.querySelector('ui-dialog-panel')
        const closeButton = dialogElement?.querySelector<HTMLButtonElement>('[data-testid="ui-close-header-button"]')
        closeButton?.click()
        fixture.detectChanges()

        await new Promise(resolve => setTimeout(resolve, 200))
        fixture.detectChanges()

        expect(document.querySelector('ui-dialog-panel')).toBeNull()
      }
    })

    it('closes dialog when cancel button is clicked', async () => {
      openDialog()

      if (isPlatformBrowser(platformId)) {
        const dialogElement = document.querySelector('ui-dialog-panel')
        const cancelButton = dialogElement?.querySelector<HTMLButtonElement>('[data-testid="ui-cancel-button"]')
        cancelButton?.click()
        fixture.detectChanges()

        await new Promise(resolve => setTimeout(resolve, 200))
        fixture.detectChanges()

        expect(document.querySelector('ui-dialog-panel')).toBeNull()
      }
    })

    it('closes dialog when ok button is clicked', async () => {
      openDialog()

      if (isPlatformBrowser(platformId)) {
        const dialogElement = document.querySelector('ui-dialog-panel')
        const okButton = dialogElement?.querySelector<HTMLButtonElement>('[data-testid="ui-ok-button"]')
        okButton?.click()
        fixture.detectChanges()

        await new Promise(resolve => setTimeout(resolve, 200))
        fixture.detectChanges()

        expect(document.querySelector('ui-dialog-panel')).toBeNull()
      }
    })
  })

  describe('dialog with icons', () => {
    let fixture: ComponentFixture<DialogWithIconsTestHostComponent>

    beforeEach(() => {
      fixture = TestBed.createComponent(DialogWithIconsTestHostComponent)
      fixture.detectChanges()
    })

    function openDialog() {
      const button = fixture.nativeElement.querySelector('button')
      button.click()
      fixture.detectChanges()
    }

    it('creates dialog with ok and cancel icons', () => {
      openDialog()

      if (isPlatformBrowser(platformId)) {
        const dialogElement = document.querySelector('ui-dialog-panel')
        expect(dialogElement).toBeTruthy()

        const okButton = dialogElement?.querySelector('[data-testid="ui-ok-button"]')
        expect(okButton?.textContent).toContain('Confirm')

        const cancelButton = dialogElement?.querySelector('[data-testid="ui-cancel-button"]')
        expect(cancelButton?.textContent).toContain('Go Back')
      }
    })

    it('renders ng-icon elements in buttons', () => {
      openDialog()

      if (isPlatformBrowser(platformId)) {
        const dialogElement = document.querySelector('ui-dialog-panel')

        const okButton = dialogElement?.querySelector('[data-testid="ui-ok-button"]')
        const okIcon = okButton?.querySelector('ng-icon')
        expect(okIcon).toBeTruthy()

        const cancelButton = dialogElement?.querySelector('[data-testid="ui-cancel-button"]')
        const cancelIcon = cancelButton?.querySelector('ng-icon')
        expect(cancelIcon).toBeTruthy()
      }
    })
  })

  describe('dialog without footer', () => {
    let fixture: ComponentFixture<DialogNoFooterTestHostComponent>

    beforeEach(() => {
      fixture = TestBed.createComponent(DialogNoFooterTestHostComponent)
      fixture.detectChanges()
    })

    function openDialog() {
      const button = fixture.nativeElement.querySelector('button')
      button.click()
      fixture.detectChanges()
    }

    it('hides footer when hideFooter is true', () => {
      openDialog()

      if (isPlatformBrowser(platformId)) {
        const dialogElement = document.querySelector('ui-dialog-panel')
        expect(dialogElement).toBeTruthy()

        const okButton = dialogElement?.querySelector('[data-testid="ui-ok-button"]')
        expect(okButton).toBeNull()

        const cancelButton = dialogElement?.querySelector('[data-testid="ui-cancel-button"]')
        expect(cancelButton).toBeNull()
      }
    })
  })
})

describe('UiDialogOptions', () => {
  it('has default noop function for onOk', () => {
    const options = new UiDialogOptions()
    expect(typeof options.onOk).toBe('function')
  })

  it('has default noop function for onCancel', () => {
    const options = new UiDialogOptions()
    expect(typeof options.onCancel).toBe('function')
  })

  it('accepts string content', () => {
    const options = new UiDialogOptions()
    options.content = 'Simple string'
    expect(options.content).toBe('Simple string')
  })

  it('accepts custom width', () => {
    const options = new UiDialogOptions()
    options.width = '600px'
    expect(options.width).toBe('600px')
  })

  it('accepts custom classes', () => {
    const options = new UiDialogOptions()
    options.customClasses = 'my-custom-class'
    expect(options.customClasses).toBe('my-custom-class')
  })

  it('accepts ok disabled option', () => {
    const options = new UiDialogOptions()
    options.okDisabled = true
    expect(options.okDisabled).toBe(true)
  })

  it('accepts ok destructive option', () => {
    const options = new UiDialogOptions()
    options.okDestructive = true
    expect(options.okDestructive).toBe(true)
  })

  it('accepts closable option as false', () => {
    const options = new UiDialogOptions()
    options.closable = false
    expect(options.closable).toBe(false)
  })

  it('accepts null for cancel text to hide button', () => {
    const options = new UiDialogOptions()
    options.cancelText = null
    expect(options.cancelText).toBeNull()
  })

  it('accepts null for ok text to hide button', () => {
    const options = new UiDialogOptions()
    options.okText = null
    expect(options.okText).toBeNull()
  })
})
