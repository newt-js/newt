import { isPlatformBrowser }       from '@angular/common'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { PLATFORM_ID }             from '@angular/core'
import type { TemplateRef }        from '@angular/core'
import { ViewChild }               from '@angular/core'
import { inject }                  from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { UiButton }                from '@newt-js/ui/button'
// --------------------------------------------------------
import type { UiSheetRef }         from './sheet-ref'
import { UiSheetService }          from './sheet.service'

/** Default exit animation (200ms) plus a small margin, so the overlay is fully disposed. */
const CLOSE_DELAY = 250

@Component({
  imports: [UiButton],
  template: `
    <button type="button" ui-button variant="outline" (click)="openSheet()">Open basic sheet</button>
    <button type="button" ui-button variant="outline" (click)="openSheetWithTemplate()">Open sheet with template</button>
    <button type="button" ui-button variant="outline" (click)="openSheetRightSide()">Open right side sheet</button>
    <button type="button" ui-button variant="outline" (click)="openSheetWithoutFooter()">Open sheet without footer</button>

    <ng-template #testTemplate let-sheetRef="sheetRef">
      <div data-testid="template-content">
        <p>Template content</p>
        <button type="button" (click)="sheetRef.close()">Close from template</button>
      </div>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SheetTestHostComponent {
  private sheetService = inject(UiSheetService)

  @ViewChild('testTemplate', { static: true }) testTemplate!: TemplateRef<void>
  lastSheetRef?: UiSheetRef<void>

  openSheet() {
    this.lastSheetRef = this.sheetService.create({
      title: 'Test Sheet',
      description: 'This is a test sheet.',
      content: 'Test content',
    })
  }

  openSheetWithTemplate() {
    this.lastSheetRef = this.sheetService.create({
      title: 'Template Sheet',
      content: this.testTemplate,
    })
  }

  openSheetRightSide() {
    this.lastSheetRef = this.sheetService.create({
      title: 'Right Side Sheet',
      content: 'Right side content',
      side: 'right',
    })
  }

  openSheetWithoutFooter() {
    this.lastSheetRef = this.sheetService.create({
      title: 'No Footer Sheet',
      content: 'No footer content',
      hideFooter: true,
    })
  }
}

describe('UiSheet', () => {
  let component: SheetTestHostComponent
  let fixture: ComponentFixture<SheetTestHostComponent>
  let platformId: object
  let sheetService: UiSheetService

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SheetTestHostComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(SheetTestHostComponent)
    component = fixture.componentInstance
    platformId = TestBed.inject(PLATFORM_ID)
    sheetService = TestBed.inject(UiSheetService)
    fixture.detectChanges()
  })

  afterEach(() => {
    const sheetElements = document.querySelectorAll('ui-sheet-panel')
    sheetElements.forEach(sheet => sheet.remove())
  })

  function openSheet() {
    const button = fixture.nativeElement.querySelector('button')
    button.click()
    fixture.detectChanges()
  }

  function openSheetByIndex(index: number) {
    const buttons = fixture.nativeElement.querySelectorAll('button')
    buttons[index].click()
    fixture.detectChanges()
  }

  /** Opens a sheet straight from the service and waits for the overlay bindings to settle. */
  async function createSheet(config: Parameters<UiSheetService['create']>[0]) {
    const ref = sheetService.create(config)
    fixture.detectChanges()
    await fixture.whenStable()
    return ref
  }

  describe('Basic functionality', () => {
    it('should create a sheet when the button is clicked', () => {
      openSheet()

      const sheetElement = document.querySelector('ui-sheet-panel')
      if (isPlatformBrowser(platformId)) {
        expect(sheetElement).toBeTruthy()
        expect(sheetElement?.getAttribute('data-slot')).toBe('sheet-content')
      } else {
        expect(sheetElement).toBeNull()
      }
    })

    it('should display the sheet title, description and content', () => {
      openSheet()

      const sheetElement = document.querySelector('ui-sheet-panel')

      if (isPlatformBrowser(platformId)) {
        expect(sheetElement).toBeTruthy()

        const titleElement = sheetElement?.querySelector('[data-testid="ui-title"]')
        expect(titleElement).toBeTruthy()
        expect(titleElement?.textContent).toContain('Test Sheet')

        const descriptionElement = sheetElement?.querySelector('[data-testid="ui-description"]')
        expect(descriptionElement).toBeTruthy()
        expect(descriptionElement?.textContent).toContain('This is a test sheet.')

        const contentElement = sheetElement?.querySelector('[data-testid="ui-content"]')
        expect(contentElement).toBeTruthy()
        expect(contentElement?.textContent).toContain('Test content')
      } else {
        expect(sheetElement).toBeNull()
      }
    })

    it('should render the close button with an accessible label', () => {
      openSheet()

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const closeButton = document.querySelector('[data-testid="ui-close-header-button"]')
      expect(closeButton).toBeTruthy()
      expect(closeButton?.getAttribute('data-slot')).toBe('sheet-close')
      expect(closeButton?.querySelector('.sr-only')?.textContent).toContain('Close')
    })

    it('should open without content when content is omitted', async () => {
      const ref = await createSheet({ title: 'No content', description: 'Header only' })

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const sheetElement = document.querySelector('ui-sheet-panel')
      expect(sheetElement).toBeTruthy()
      expect(sheetElement?.querySelector('[data-slot="sheet-title"]')?.textContent).toContain('No content')
      expect(sheetElement?.querySelector('[data-testid="ui-content"]')).toBeNull()
      expect(ref.componentInstance()).toBeNull()
    })

    it('should hide the close button when closable is false', async () => {
      await createSheet({
        title: 'Not closable',
        content: 'content',
        closable: false,
      })

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const sheetElement = document.querySelector('ui-sheet-panel')
      expect(sheetElement).toBeTruthy()
      expect(sheetElement?.querySelector('[data-testid="ui-close-header-button"]')).toBeNull()
    })
  })

  describe('Sheet interactions', () => {
    it('should close the sheet when the cancel button is clicked', async () => {
      openSheet()

      if (isPlatformBrowser(platformId)) {
        const sheetElement = document.querySelector('ui-sheet-panel')
        expect(sheetElement).toBeTruthy()

        const cancelButton = sheetElement?.querySelector<HTMLButtonElement>('[data-testid="ui-cancel-button"]')
        expect(cancelButton).toBeTruthy()
        cancelButton?.click()
        fixture.detectChanges()

        await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
        expect(document.querySelector('ui-sheet-panel')).toBeNull()
      }
    })

    it('should close the sheet when the ok button is clicked', async () => {
      openSheet()

      if (isPlatformBrowser(platformId)) {
        const sheetElement = document.querySelector('ui-sheet-panel')
        expect(sheetElement).toBeTruthy()

        const okButton = sheetElement?.querySelector<HTMLButtonElement>('[data-testid="ui-ok-button"]')
        expect(okButton).toBeTruthy()
        okButton?.click()
        fixture.detectChanges()

        await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
        expect(document.querySelector('ui-sheet-panel')).toBeNull()
      }
    })

    it('should close the sheet when the x button is clicked', async () => {
      openSheet()

      if (isPlatformBrowser(platformId)) {
        const sheetElement = document.querySelector('ui-sheet-panel')
        expect(sheetElement).toBeTruthy()

        const closeButton = sheetElement?.querySelector<HTMLButtonElement>('[data-testid="ui-close-header-button"]')
        expect(closeButton).toBeTruthy()
        closeButton?.click()
        fixture.detectChanges()

        await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
        expect(document.querySelector('ui-sheet-panel')).toBeNull()
      }
    })

    it('should add the leave class while closing', async () => {
      openSheet()

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const sheetElement = document.querySelector('ui-sheet-panel') as HTMLElement
      component.lastSheetRef?.close()
      fixture.detectChanges()

      expect(sheetElement.getAttribute('data-state')).toBe('closed')

      await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
      expect(document.querySelector('ui-sheet-panel')).toBeNull()
    })

    it('should prevent multiple close() calls from queuing duplicate disposals', async () => {
      openSheet()

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const closeButton = document.querySelector<HTMLButtonElement>('[data-testid="ui-close-header-button"]')
      closeButton?.click()
      closeButton?.click()
      closeButton?.click()
      fixture.detectChanges()

      await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
      expect(document.querySelector('ui-sheet-panel')).toBeNull()
    })
  })

  describe('Sheet variants', () => {
    it('should create a sheet with right side variant', () => {
      openSheetByIndex(2) // Right side sheet button

      if (isPlatformBrowser(platformId)) {
        const sheetElement = document.querySelector('ui-sheet-panel')
        expect(sheetElement).toBeTruthy()
        expect(sheetElement?.getAttribute('data-side')).toBe('right')
        expect(sheetElement?.classList.contains('right-0')).toBeTruthy()
        expect(sheetElement?.classList.contains('border-l')).toBeTruthy()
      }
    })

    it('should default to the right side when side is omitted', () => {
      openSheet()

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const sheetElement = document.querySelector('ui-sheet-panel')
      expect(sheetElement?.getAttribute('data-side')).toBe('right')
      expect(sheetElement?.classList.contains('right-0')).toBeTruthy()
      expect(sheetElement?.classList.contains('border-l')).toBeTruthy()
    })

    it.each([
      ['top', ['top-0', 'inset-x-0', 'border-b']],
      ['right', ['right-0', 'inset-y-0', 'border-l']],
      ['bottom', ['bottom-0', 'inset-x-0', 'border-t']],
      ['left', ['left-0', 'inset-y-0', 'border-r']],
    ] as const)('should apply the positioning classes for side "%s"', async (side, expectedClasses) => {
      await createSheet({ title: `Sheet ${side}`, content: 'content', side: side })

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const sheetElement = document.querySelector('ui-sheet-panel') as HTMLElement
      expect(sheetElement.getAttribute('data-side')).toBe(side)
      for (const expectedClass of expectedClasses) {
        expect(sheetElement.classList.contains(expectedClass)).toBe(true)
      }
    })

    it('should apply the small size classes on a left sheet', async () => {
      await createSheet({ title: 'Small', content: 'content', side: 'left', size: 'sm' })

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const sheetElement = document.querySelector('ui-sheet-panel') as HTMLElement
      // twMerge keeps the compound width and drops the base `w-3/4`.
      expect(sheetElement.classList.contains('w-1/2')).toBe(true)
      expect(sheetElement.classList.contains('w-3/4')).toBe(false)
      expect(sheetElement.classList.contains('sm:max-w-xs')).toBe(true)
    })

    it('should apply the large size classes on a top sheet', async () => {
      await createSheet({ title: 'Large', content: 'content', side: 'top', size: 'lg' })

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const sheetElement = document.querySelector('ui-sheet-panel') as HTMLElement
      expect(sheetElement.classList.contains('h-3/4')).toBe(true)
      expect(sheetElement.classList.contains('h-auto')).toBe(false)
    })

    it('should create a sheet without footer when hideFooter is true', () => {
      openSheetByIndex(3) // No footer sheet button

      if (isPlatformBrowser(platformId)) {
        const sheetElement = document.querySelector('ui-sheet-panel')
        expect(sheetElement).toBeTruthy()

        const footerElement = sheetElement?.querySelector('[data-slot="sheet-footer"]')
        expect(footerElement).toBeNull()

        const okButton = sheetElement?.querySelector('[data-testid="ui-ok-button"]')
        const cancelButton = sheetElement?.querySelector('[data-testid="ui-cancel-button"]')
        expect(okButton).toBeNull()
        expect(cancelButton).toBeNull()
      }
    })

    it('should disable the ok button when okDisabled is true', async () => {
      await createSheet({ title: 'Disabled', content: 'content', okDisabled: true })

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const okButton = document.querySelector<HTMLButtonElement>('[data-testid="ui-ok-button"]')
      expect(okButton).toBeTruthy()
      expect(okButton?.hasAttribute('disabled')).toBe(true)
      expect(okButton?.getAttribute('aria-disabled')).toBe('true')
    })

    it('should apply custom classes on top of the variant classes', async () => {
      await createSheet({ title: 'Custom', content: 'content', customClasses: ['gap-8', 'p-2'] })

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const sheetElement = document.querySelector('ui-sheet-panel') as HTMLElement
      expect(sheetElement.classList.contains('gap-8')).toBe(true)
      expect(sheetElement.classList.contains('p-2')).toBe(true)
      expect(sheetElement.classList.contains('gap-4')).toBe(false)
    })
  })

  describe('Accessibility', () => {
    it('should expose role=dialog and aria-modal on the host', () => {
      openSheet()

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const sheetElement = document.querySelector('ui-sheet-panel') as HTMLElement
      expect(sheetElement).toBeTruthy()
      expect(sheetElement.getAttribute('role')).toBe('dialog')
      expect(sheetElement.getAttribute('aria-modal')).toBe('true')
    })

    it('should link aria-labelledby to the title and aria-describedby to the description', () => {
      openSheet()

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const sheetElement = document.querySelector('ui-sheet-panel') as HTMLElement
      const labelledBy = sheetElement.getAttribute('aria-labelledby')
      const describedBy = sheetElement.getAttribute('aria-describedby')

      expect(labelledBy).toBeTruthy()
      expect(describedBy).toBeTruthy()
      expect(document.getElementById(labelledBy!)?.textContent).toContain('Test Sheet')
      expect(document.getElementById(describedBy!)?.textContent).toContain('This is a test sheet.')
    })

    it('should omit aria-labelledby and aria-describedby when there is no title or description', async () => {
      await createSheet({ content: 'content only' })

      if (!isPlatformBrowser(platformId)) {
        return
      }

      const sheetElement = document.querySelector('ui-sheet-panel') as HTMLElement
      expect(sheetElement.getAttribute('aria-labelledby')).toBeNull()
      expect(sheetElement.getAttribute('aria-describedby')).toBeNull()
    })
  })

  describe('Template content', () => {
    it('should render template content correctly', () => {
      openSheetByIndex(1) // Template sheet button

      if (isPlatformBrowser(platformId)) {
        const sheetElement = document.querySelector('ui-sheet-panel')
        expect(sheetElement).toBeTruthy()

        const templateContent = sheetElement?.querySelector('[data-testid="template-content"]')
        expect(templateContent).toBeTruthy()
        expect(templateContent?.textContent).toContain('Template content')
      }
    })
  })

  describe('SSR compatibility', () => {
    it('should handle SSR environment gracefully', () => {
      openSheet()

      if (!isPlatformBrowser(platformId)) {
        const sheetElement = document.querySelector('ui-sheet-panel')
        expect(sheetElement).toBeNull()
        expect(component.lastSheetRef).toBeTruthy()
      }
    })
  })

  describe('Sheet service', () => {
    it('should create sheet with custom configuration', () => {
      const sheetRef = sheetService.create({
        title: 'Custom Sheet',
        content: 'Custom content',
        okText: 'Save',
        cancelText: 'Discard',
        side: 'top',
      })

      expect(sheetRef).toBeTruthy()

      if (isPlatformBrowser(platformId)) {
        const sheetElement = document.querySelector('ui-sheet-panel') as HTMLElement
        expect(sheetElement).toBeTruthy()
      }
    })

    it('should apply custom width and height', async () => {
      sheetService.create({
        title: 'Custom Dimensions Sheet',
        content: 'Custom content',
        side: 'right',
        width: '500px',
        height: '80vh',
      })

      if (isPlatformBrowser(platformId)) {
        const sheetElement = document.querySelector('ui-sheet-panel') as HTMLElement
        expect(sheetElement).toBeTruthy()

        fixture.detectChanges()
        await fixture.whenStable()

        expect(sheetElement.style.width).toBe('500px')
        expect(sheetElement.style.height).toBe('80vh')
      }
    })

    it('should apply default dimensions based on side', async () => {
      sheetService.create({
        title: 'Default Dimensions Sheet',
        content: 'Default content',
        side: 'left',
      })

      if (isPlatformBrowser(platformId)) {
        const sheetElement = document.querySelector('ui-sheet-panel') as HTMLElement
        expect(sheetElement).toBeTruthy()

        fixture.detectChanges()
        await fixture.whenStable()

        expect(sheetElement.style.width).toBe('')
        expect(sheetElement.style.height).toBe('')
        expect(sheetElement?.classList.contains('w-3/4')).toBeTruthy()
        expect(sheetElement?.classList.contains('h-full')).toBeTruthy()
      }
    })

    it('should handle sheet callbacks', () => {
      let okClicked = false
      let cancelClicked = false

      sheetService.create({
        title: 'Callback Sheet',
        content: 'Callback content',
        onOk: () => {
          okClicked = true
          return false
        }, // return false to prevent closing
        onCancel: () => {
          cancelClicked = true
          return false
        }, // return false to prevent closing
      })

      if (isPlatformBrowser(platformId)) {
        const sheetElement = document.querySelector('ui-sheet-panel')
        expect(sheetElement).toBeTruthy()

        const okButton = sheetElement?.querySelector<HTMLButtonElement>('[data-testid="ui-ok-button"]')
        const cancelButton = sheetElement?.querySelector<HTMLButtonElement>('[data-testid="ui-cancel-button"]')

        if (okButton && cancelButton) {
          okButton.click()
          fixture.detectChanges()
          expect(okClicked).toBeTruthy()

          cancelButton.click()
          fixture.detectChanges()
          expect(cancelClicked).toBeTruthy()
        }
      }
    })
  })
})
