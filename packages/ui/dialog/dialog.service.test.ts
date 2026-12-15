import { Overlay }                 from '@angular/cdk/overlay'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { TestBed }                 from '@angular/core/testing'
import { fakeAsync }               from '@angular/core/testing'
import { tick }                    from '@angular/core/testing'
import { lucideCheck }             from '@ng-icons/lucide'
// --------------------------------------------------------
import { UiDialogOptions }         from './dialog-container'
import { UiDialogRef }             from './dialog-ref'
import { UiDialogService }         from './dialog.service'

@Component({
  template: '<p>Test Content</p>',
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestContentComponent {}

@Component({
  template: '<p>Own slot</p>',
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { 'data-slot': 'custom-slot' },
})
class OwnSlotContentComponent {}

describe('UiDialogService', () => {
  let service: UiDialogService

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [UiDialogService, Overlay],
    })

    service = TestBed.inject(UiDialogService)
  })

  afterEach(() => {
    const overlays = document.querySelectorAll('.cdk-overlay-container')
    overlays.forEach(overlay => overlay.remove())
  })

  describe('create', () => {
    it('creates a dialog ref with string content', () => {
      const config = new UiDialogOptions()
      config.title = 'Test Dialog'
      config.content = 'Test Content'

      const dialogRef = service.create(config)

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
    })

    it('creates a dialog ref with component content', () => {
      const config = new UiDialogOptions()
      config.content = TestContentComponent

      const dialogRef = service.create<unknown, unknown>(config)

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
    })

    // `content` is optional: a confirm with a title and buttons needs no body.
    it('creates a dialog ref with no content at all', () => {
      const config = new UiDialogOptions()
      config.title = 'Delete this?'
      config.description = 'This cannot be undone.'

      expect(() => service.create(config)).not.toThrow()
      expect(service.create(config)).toBeInstanceOf(UiDialogRef)
    })

    it('creates a dialog ref with custom data', () => {
      const config = new UiDialogOptions<unknown, { id: number }>()
      config.content = TestContentComponent
      config.data = { id: 123 }

      const dialogRef = service.create<unknown, { id: number }>(config)

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
    })
  })

  describe('dialog options', () => {
    it('creates dialog with ok icon option', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.title = 'Confirm Action'
      config.content = 'Are you sure?'
      config.okIcon = lucideCheck

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      const okButton = dialogElement?.querySelector('[data-testid="ui-ok-button"]')
      expect(okButton).toBeTruthy()
      const okIcon = okButton?.querySelector('ng-icon')
      expect(okIcon).toBeTruthy()
    }))

    it('creates dialog with cancel icon option', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'Test'
      config.cancelIcon = '<svg>test</svg>'

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      const cancelButton = dialogElement?.querySelector('[data-testid="ui-cancel-button"]')
      expect(cancelButton).toBeTruthy()
      const cancelIcon = cancelButton?.querySelector('ng-icon')
      expect(cancelIcon).toBeTruthy()
    }))

    it('creates dialog with both ok and cancel icons', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'Test'
      config.okIcon = lucideCheck
      config.cancelIcon = '<svg>cancel</svg>'

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      const okButton = dialogElement?.querySelector('[data-testid="ui-ok-button"]')
      const cancelButton = dialogElement?.querySelector('[data-testid="ui-cancel-button"]')
      expect(okButton?.querySelector('ng-icon')).toBeTruthy()
      expect(cancelButton?.querySelector('ng-icon')).toBeTruthy()
    }))

    it('creates dialog with hideFooter option', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'No footer'
      config.hideFooter = true

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      const footer = dialogElement?.querySelector('footer')
      expect(footer).toBeNull()
    }))

    it('creates dialog with custom width', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'Custom width'
      config.width = '500px'

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      expect(dialogElement?.getAttribute('style')).toContain('width: 500px')
    }))

    it('creates dialog with disabled ok button', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'Disabled ok'
      config.okDisabled = true

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      const okButton = dialogElement?.querySelector('[data-testid="ui-ok-button"]')
      expect(okButton?.getAttribute('data-disabled')).toBe('true')
    }))

    it('creates dialog with destructive ok button', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'Destructive action'
      config.okDestructive = true

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      const okButton = dialogElement?.querySelector('[data-testid="ui-ok-button"]')
      expect(okButton?.className).toContain('destructive')
    }))

    it('creates dialog with closable set to false', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'Not closable'
      config.closable = false

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      const closeButton = dialogElement?.querySelector('[data-testid="ui-close-header-button"]')
      expect(closeButton).toBeNull()
    }))

    it('creates dialog with custom cancel text', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'Test'
      config.cancelText = 'Go Back'

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      const cancelButton = dialogElement?.querySelector('[data-testid="ui-cancel-button"]')
      expect(cancelButton?.textContent?.trim()).toBe('Go Back')
    }))

    it('creates dialog with custom ok text', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'Test'
      config.okText = 'Proceed'

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      const okButton = dialogElement?.querySelector('[data-testid="ui-ok-button"]')
      expect(okButton?.textContent?.trim()).toBe('Proceed')
    }))

    it('creates dialog with hidden cancel button', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'Test'
      config.cancelText = null

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      const cancelButton = dialogElement?.querySelector('[data-testid="ui-cancel-button"]')
      expect(cancelButton).toBeNull()
    }))

    it('creates dialog with hidden ok button', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'Test'
      config.okText = null

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      const okButton = dialogElement?.querySelector('[data-testid="ui-ok-button"]')
      expect(okButton).toBeNull()
    }))

    it('creates dialog with title and description', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.title = 'Dialog Title'
      config.description = 'Dialog description text'
      config.content = 'Content'

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      const titleElement = dialogElement?.querySelector('[data-testid="ui-title"]')
      expect(titleElement?.textContent?.trim()).toBe('Dialog Title')
      const descriptionElement = dialogElement?.querySelector('[data-testid="ui-description"]')
      expect(descriptionElement?.textContent?.trim()).toBe('Dialog description text')
    }))

    it('creates dialog with custom classes', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'Test'
      config.customClasses = 'custom-class another-class'

      const dialogRef = service.create(config)
      tick()

      expect(dialogRef).toBeInstanceOf(UiDialogRef)
      const dialogElement = document.querySelector('ui-dialog-panel')
      expect(dialogElement).toBeTruthy()
      expect(dialogElement?.classList.contains('custom-class')).toBe(true)
      expect(dialogElement?.classList.contains('another-class')).toBe(true)
    }))
  })

  // The service renders the declarative form's panel, so its content sits in the panel grid the same
  // way: no gap for a missing body, and the panel gap between what a content component renders.
  describe('content layout', () => {
    it('renders the content wrapper as display: contents so it adds no box of its own', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.title = 'Title only'
      config.hideFooter = true

      service.create(config)
      tick()

      const main = document.querySelector('ui-dialog-panel main')
      expect(main?.classList.contains('contents')).toBe(true)
      expect(main?.children.length).toBe(0)
    }))

    it('marks a component passed as content with the dialog-body slot', fakeAsync(() => {
      const config = new UiDialogOptions<TestContentComponent, unknown>()
      config.content = TestContentComponent

      service.create<TestContentComponent, unknown>(config)
      tick()

      const host = document.querySelector('ui-dialog-panel main > [data-slot="dialog-body"]')
      expect(host).toBeTruthy()
      expect(host?.textContent).toContain('Test Content')
    }))

    it('keeps a data-slot the content component sets on its own host', fakeAsync(() => {
      const config = new UiDialogOptions<OwnSlotContentComponent, unknown>()
      config.content = OwnSlotContentComponent

      service.create<OwnSlotContentComponent, unknown>(config)
      tick()

      expect(document.querySelector('ui-dialog-panel main > [data-slot="custom-slot"]')).toBeTruthy()
      expect(document.querySelector('[data-slot="dialog-body"]')).toBeNull()
    }))

    it('leaves string content out of the dialog-body slot', fakeAsync(() => {
      const config = new UiDialogOptions()
      config.content = 'Plain <b>text</b>'

      service.create(config)
      tick()

      expect(document.querySelector('[data-testid="ui-content"]')?.getAttribute('data-slot')).toBeNull()
    }))
  })

  describe('dialog ref', () => {
    it('returns a dialog ref with close method', () => {
      const config = new UiDialogOptions()
      config.content = 'Test'

      const dialogRef = service.create(config)

      expect(typeof dialogRef.close).toBe('function')
    })

    it('returns a dialog ref with componentInstance property', () => {
      const config = new UiDialogOptions()
      config.content = 'Test'

      const dialogRef = service.create(config)

      expect(dialogRef.componentInstance).toBeDefined()
    })
  })
})
