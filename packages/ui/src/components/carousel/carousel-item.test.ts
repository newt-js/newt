import type { ComponentFixture } from '@angular/core/testing'
import { TestBed }               from '@angular/core/testing'
import { EVENT_MANAGER_PLUGINS } from '@angular/platform-browser'
// --------------------------------------------------------
import { UiEventManagerPlugin }  from '../../core/provider/event-manager-plugins/event-manager-plugin'
import { UiCarousel }            from './carousel'
import { UiCarouselItem }        from './carousel-item'

describe('UiCarouselItem', () => {
  let component: UiCarouselItem
  let fixture: ComponentFixture<UiCarouselItem>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiCarouselItem],
      providers: [
        UiCarousel,
        {
          provide: EVENT_MANAGER_PLUGINS,
          useClass: UiEventManagerPlugin,
          multi: true,
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(UiCarouselItem)
    component = fixture.componentInstance
  })

  it('should create component', () => {
    expect(component).toBeTruthy()
  })
})
