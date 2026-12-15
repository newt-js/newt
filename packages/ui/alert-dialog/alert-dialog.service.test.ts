import { Overlay }              from '@angular/cdk/overlay'
import { EventEmitter }         from '@angular/core'
import { TestBed }              from '@angular/core/testing'
import { fakeAsync }            from '@angular/core/testing'
import { tick }                 from '@angular/core/testing'
// --------------------------------------------------------
import { UiAlertDialogService } from './alert-dialog.service'

describe('UiAlertDialogService', () => {
  let service: UiAlertDialogService

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [UiAlertDialogService, Overlay],
    })

    service = TestBed.inject(UiAlertDialogService)
  })

  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach(overlay => overlay.remove())
  })

  const click = (testId: string) => {
    TestBed.tick()
    // The newest dialog is the last one in the overlay container.
    const buttons = document.querySelectorAll<HTMLButtonElement>(`[data-testid="${testId}"]`)
    buttons[buttons.length - 1].click()
  }

  // An alert dialog has no content component, so the footer callbacks get its `data`: it tells them
  // which record the user confirmed.
  describe('footer callbacks', () => {
    it('passes data to onOk', fakeAsync(() => {
      const onOk = jest.fn()

      service.confirm({ title: 'Delete run?', data: { runId: 'run-1' }, onOk })
      click('ui-alert-ok-button')
      tick(200)

      expect(onOk).toHaveBeenCalledWith({ runId: 'run-1' })
    }))

    it('passes data to onCancel', fakeAsync(() => {
      const onCancel = jest.fn()

      service.confirm({ title: 'Delete run?', data: { runId: 'run-1' }, onCancel })
      click('ui-alert-cancel-button')
      tick(200)

      expect(onCancel).toHaveBeenCalledWith({ runId: 'run-1' })
    }))

    it('emits data through an EventEmitter callback', fakeAsync(() => {
      const onOk = new EventEmitter<{ runId: string }>()
      const received: { runId: string }[] = []
      onOk.subscribe(data => received.push(data))

      service.confirm({ title: 'Delete run?', data: { runId: 'run-1' }, onOk })
      click('ui-alert-ok-button')
      tick(200)

      expect(received).toEqual([{ runId: 'run-1' }])
    }))

    it('passes undefined when no data is given', fakeAsync(() => {
      const onOk = jest.fn()

      service.confirm({ title: 'Continue?', onOk })
      click('ui-alert-ok-button')
      tick(200)

      expect(onOk).toHaveBeenCalledWith(undefined)
    }))

    it('still closes after onOk and keeps the dialog open when it returns false', fakeAsync(() => {
      const closing = service.confirm({ title: 'Continue?', data: { id: 1 }, onOk: () => undefined })
      click('ui-alert-ok-button')
      tick(200)
      expect(closing.isClosing()).toBe(true)

      const staying = service.confirm({ title: 'Continue?', data: { id: 2 }, onOk: () => false })
      click('ui-alert-ok-button')
      tick(200)
      expect(staying.isClosing()).toBe(false)

      staying.close()
      tick(200)
    }))
  })
})
