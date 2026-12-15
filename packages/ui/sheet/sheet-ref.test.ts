import { isPlatformBrowser }       from '@angular/common'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { PLATFORM_ID }             from '@angular/core'
import { inject }                  from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { UiButton }                from '@newt-js/ui/button'
// --------------------------------------------------------
import { UiSheetService }          from './sheet.service'

/** Default exit animation (200ms) plus a small margin, so the overlay is fully disposed. */
const CLOSE_DELAY = 250

@Component({
  imports: [UiButton],
  template: `
    <button type="button" ui-button variant="outline" (click)="openSheet()">Open sheet</button>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SheetRefTestHostComponent {
  private readonly sheetService = inject(UiSheetService)

  openSheet() {
    this.sheetService.create({
      title: 'Test Sheet',
      description: 'This is a test sheet.',
      content: 'Test content',
    })
  }
}

describe('UiSheetRef', () => {
  let fixture: ComponentFixture<SheetRefTestHostComponent>
  let platformId: object
  let sheetService: UiSheetService

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SheetRefTestHostComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(SheetRefTestHostComponent)
    platformId = TestBed.inject(PLATFORM_ID)
    sheetService = TestBed.inject(UiSheetService)
    fixture.detectChanges()
  })

  afterEach(() => {
    document.querySelectorAll('ui-sheet-panel').forEach(sheet => sheet.remove())
  })

  describe('[signals]', () => {
    it('should reflect close state and result in isClosing/result signals', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      const ref = sheetService.create<unknown, unknown>({ title: 'Signal test', content: 'x' })

      expect(ref.isClosing()).toBe(false)
      expect(ref.result()).toBeUndefined()

      ref.close('done')

      expect(ref.isClosing()).toBe(true)
      expect(ref.result()).toBe('done')

      await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
      expect(document.querySelector('ui-sheet-panel')).toBeNull()
    })

    it('should expose the content component instance', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      const ref = sheetService.create({ title: 'Instance', content: UiButton })

      expect(ref.componentInstance()).toBeInstanceOf(UiButton)

      ref.close()
      await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
    })

    it('should leave componentInstance null for string content', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      const ref = sheetService.create({ title: 'String', content: 'plain' })

      expect(ref.componentInstance()).toBeNull()

      ref.close()
      await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
    })
  })

  describe('[stack management]', () => {
    it('should only close the topmost sheet when Escape is pressed', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      const first = sheetService.create({ title: 'First', content: 'one' })
      const second = sheetService.create({ title: 'Second', content: 'two' })
      await new Promise(resolve => setTimeout(resolve, 50))

      let sheets = document.querySelectorAll('ui-sheet-panel')
      expect(sheets.length).toBe(2)

      const topOverlay = sheets[1].closest('.cdk-overlay-pane') as HTMLElement
      topOverlay.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))

      sheets = document.querySelectorAll('ui-sheet-panel')
      expect(sheets.length).toBe(1)
      expect(second.isClosing()).toBe(true)
      expect(first.isClosing()).toBe(false)
      expect(sheets[0].querySelector('[data-testid="ui-title"]')?.textContent).toContain('First')

      first.close()
      await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
    })
  })

  describe('[focus restoration]', () => {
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

      const sheet = document.querySelector('ui-sheet-panel')
      expect(sheet).toBeTruthy()

      sheet?.querySelector<HTMLButtonElement>('[data-testid="ui-cancel-button"]')?.click()
      fixture.detectChanges()
      await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))

      expect(document.querySelector('ui-sheet-panel')).toBeNull()
      expect(document.activeElement).toBe(trigger)
    })
  })

  describe('[duration]', () => {
    it('should propagate duration to the --ui-sheet-duration CSS custom property', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      const ref = sheetService.create<unknown, unknown>({ title: 'Duration', content: 'x', duration: 400 })
      await new Promise(resolve => setTimeout(resolve, 50))

      const sheet = document.querySelector('ui-sheet-panel') as HTMLElement
      expect(sheet.style.getPropertyValue('--ui-sheet-duration')).toBe('400ms')

      ref.close()

      // Still attached before the configured duration elapses.
      await new Promise(resolve => setTimeout(resolve, 200))
      expect(document.querySelector('ui-sheet-panel')).toBeTruthy()

      await new Promise(resolve => setTimeout(resolve, 300))
      expect(document.querySelector('ui-sheet-panel')).toBeNull()
    })
  })

  describe('[mask]', () => {
    it('should not close on backdrop click when closeOnOutsideClick is false', async () => {
      if (!isPlatformBrowser(platformId)) {
        return
      }

      const ref = sheetService.create({ title: 'Masked', content: 'x', closeOnOutsideClick: false })
      await new Promise(resolve => setTimeout(resolve, 50))

      const backdrop = document.querySelector('.cdk-overlay-backdrop') as HTMLElement
      expect(backdrop).toBeTruthy()
      backdrop.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      backdrop.click()

      await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
      expect(ref.isClosing()).toBe(false)
      expect(document.querySelector('ui-sheet-panel')).toBeTruthy()

      ref.close()
      await new Promise(resolve => setTimeout(resolve, CLOSE_DELAY))
    })
  })
})
