import { EVENT_MANAGER_PLUGINS }  from '@angular/platform-browser'
import { render }                 from '@testing-library/angular'
import { screen }                 from '@testing-library/angular'
import { default as userEvent }   from '@testing-library/user-event'
import type { EmblaCarouselType } from 'embla-carousel'
// --------------------------------------------------------
import { UiEventManagerPlugin }   from '../../core/provider/event-manager-plugins/event-manager-plugin'
import { UiCarousel }             from './carousel'

const SHARED_PROVIDERS = [
  {
    provide: EVENT_MANAGER_PLUGINS,
    useClass: UiEventManagerPlugin,
    multi: true,
  },
]

describe('UiCarousel', () => {
  let mockEmblaApi: jest.Mocked<EmblaCarouselType>

  beforeEach(() => {
    mockEmblaApi = {
      scrollNext: jest.fn(),
      scrollPrev: jest.fn(),
      selectedScrollSnap: jest.fn().mockReturnValue(0),
      canScrollNext: jest.fn().mockReturnValue(true),
      canScrollPrev: jest.fn().mockReturnValue(false),
      scrollSnapList: jest.fn().mockReturnValue([0, 1, 2]),
      scrollProgress: jest.fn().mockReturnValue(0),
      scrollTo: jest.fn(),
      containerNode: jest.fn().mockReturnValue(document.createElement('div')),
      rootNode: jest.fn().mockReturnValue(document.createElement('div')),
      slidesInView: jest.fn().mockReturnValue([0]),
      slideNodes: jest.fn().mockReturnValue([]),
    } as unknown as jest.Mocked<EmblaCarouselType>
  })

  it('creates successfully', async () => {
    await render(UiCarousel, {
      providers: SHARED_PROVIDERS,
    })
    expect(screen.getByRole('region')).toBeInTheDocument()
  })

  it('handles slide navigation', async () => {
    const { fixture } = await render(UiCarousel, {
      providers: SHARED_PROVIDERS,
    })
    const component = fixture.componentInstance
    component.onEmblaChange('init', mockEmblaApi)

    mockEmblaApi.selectedScrollSnap.mockReturnValue(1)
    mockEmblaApi.canScrollPrev.mockReturnValue(true)
    component.onEmblaChange('select', mockEmblaApi)
    fixture.detectChanges()

    expect(component['selectedIndex']()).toBe(1)
    expect(component['canScrollPrev']()).toBeTruthy()
  })

  it('emits selected event on user interaction', async () => {
    const { fixture } = await render(UiCarousel, {
      providers: SHARED_PROVIDERS,
    })
    const component = fixture.componentInstance
    const emitSpy = jest.spyOn(component.selected, 'emit')
    component.onEmblaChange('init', mockEmblaApi)

    const nextButton = screen.getByLabelText('Next slide')
    nextButton.click()
    mockEmblaApi.selectedScrollSnap.mockReturnValue(1)
    component.onEmblaChange('select', mockEmblaApi)
    fixture.detectChanges()

    expect(emitSpy).toHaveBeenCalled()
  })

  it('handles button interaction', async () => {
    const { fixture } = await render(UiCarousel, {
      providers: SHARED_PROVIDERS,
    })
    const component = fixture.componentInstance
    const emitSpy = jest.spyOn(component.selected, 'emit')
    component.onEmblaChange('init', mockEmblaApi)

    const nextButton = screen.getByLabelText('Next slide')
    nextButton.click()
    mockEmblaApi.selectedScrollSnap.mockReturnValue(1)
    mockEmblaApi.scrollProgress.mockReturnValue(1)
    mockEmblaApi.canScrollPrev.mockReturnValue(true)
    component.onEmblaChange('select', mockEmblaApi)
    fixture.detectChanges()

    expect(emitSpy).toHaveBeenCalled()
    expect(component['selectedIndex']()).toBe(1)
    expect(mockEmblaApi.canScrollPrev()).toBeTruthy()

    const prevButton = screen.getByLabelText('Previous slide')
    prevButton.click()
    mockEmblaApi.selectedScrollSnap.mockReturnValue(0)
    mockEmblaApi.scrollProgress.mockReturnValue(0)
    mockEmblaApi.canScrollPrev.mockReturnValue(false)
    component.onEmblaChange('select', mockEmblaApi)
    fixture.detectChanges()

    expect(emitSpy).toHaveBeenCalledTimes(2)
    expect(component['selectedIndex']()).toBe(0)
    expect(mockEmblaApi.canScrollPrev()).toBeFalsy()
  })

  it('handles dot interaction', async () => {
    const { fixture } = await render(UiCarousel, {
      componentInputs: { controls: 'dot' },
      providers: SHARED_PROVIDERS,
    })
    const component = fixture.componentInstance
    const emitSpy = jest.spyOn(component.selected, 'emit')

    // The mock never reports scroll snaps, and without them no dots render.
    component['scrollSnaps'].set([0, 1, 2])
    fixture.detectChanges()

    await userEvent.click(screen.getByLabelText('Go to slide 2'))
    mockEmblaApi.selectedScrollSnap.mockReturnValue(1)
    mockEmblaApi.scrollProgress.mockReturnValue(1)
    mockEmblaApi.canScrollPrev.mockReturnValue(true)
    component.onEmblaChange('select', mockEmblaApi)
    fixture.detectChanges()

    expect(emitSpy).toHaveBeenCalled()
    expect(component['selectedIndex']()).toBe(1)
    expect(mockEmblaApi.canScrollPrev()).toBeTruthy()
  })

  it('handles drag interaction correctly', async () => {
    const { fixture } = await render(UiCarousel, {
      providers: SHARED_PROVIDERS,
    })
    const component = fixture.componentInstance
    const emitSpy = jest.spyOn(component.selected, 'emit')
    component.onEmblaChange('init', mockEmblaApi)

    component.onEmblaChange('pointerDown', mockEmblaApi)

    mockEmblaApi.selectedScrollSnap.mockReturnValue(0)
    mockEmblaApi.scrollProgress.mockReturnValue(0.5)
    component.onEmblaChange('scroll', mockEmblaApi)

    mockEmblaApi.selectedScrollSnap.mockReturnValue(1)
    mockEmblaApi.scrollProgress.mockReturnValue(1)
    mockEmblaApi.canScrollPrev.mockReturnValue(true)
    component.onEmblaChange('pointerUp', mockEmblaApi)
    component.onEmblaChange('settle', mockEmblaApi)
    component.onEmblaChange('select', mockEmblaApi)

    fixture.detectChanges()

    expect(emitSpy).toHaveBeenCalled()
    expect(component['selectedIndex']()).toBe(1)
  })

  it('handles edge cases when reaching last slide', async () => {
    const { fixture } = await render(UiCarousel, {
      providers: SHARED_PROVIDERS,
    })
    const component = fixture.componentInstance
    component.onEmblaChange('init', mockEmblaApi)

    mockEmblaApi.selectedScrollSnap.mockReturnValue(2)
    mockEmblaApi.canScrollNext.mockReturnValue(false)
    mockEmblaApi.canScrollPrev.mockReturnValue(true)
    component.onEmblaChange('select', mockEmblaApi)

    fixture.detectChanges()

    expect(component['canScrollNext']()).toBeFalsy()
    expect(component['canScrollPrev']()).toBeTruthy()
  })

  it('handles keyboard navigation with ArrowRight and ArrowLeft keys', async () => {
    const { fixture } = await render(UiCarousel, {
      providers: SHARED_PROVIDERS,
    })
    const component = fixture.componentInstance
    const emitSpy = jest.spyOn(component.selected, 'emit')

    const slideNextSpy = jest.spyOn(component, 'slideNext')
    const slidePrevSpy = jest.spyOn(component, 'slidePrevious')
    component.onEmblaChange('init', mockEmblaApi)

    const hostElement = fixture.debugElement.nativeElement as HTMLElement

    hostElement.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true,
        cancelable: true,
      }),
    )
    mockEmblaApi.selectedScrollSnap.mockReturnValue(1)
    mockEmblaApi.canScrollPrev.mockReturnValue(true)
    component.onEmblaChange('select', mockEmblaApi)
    fixture.detectChanges()

    expect(slideNextSpy).toHaveBeenCalled()
    expect(component['selectedIndex']()).toBe(1)
    expect(emitSpy).toHaveBeenCalled()

    hostElement.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        bubbles: true,
        cancelable: true,
      }),
    )
    mockEmblaApi.selectedScrollSnap.mockReturnValue(0)
    mockEmblaApi.canScrollPrev.mockReturnValue(false)
    component.onEmblaChange('select', mockEmblaApi)
    fixture.detectChanges()

    expect(slidePrevSpy).toHaveBeenCalled()
    expect(component['selectedIndex']()).toBe(0)
    expect(emitSpy).toHaveBeenCalledTimes(2)
  })
})
