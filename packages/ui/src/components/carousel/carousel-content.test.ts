import type { ComponentFixture } from '@angular/core/testing'
import { TestBed }               from '@angular/core/testing'
import { EVENT_MANAGER_PLUGINS } from '@angular/platform-browser'
// --------------------------------------------------------
import { UiEventManagerPlugin }  from '../../core/provider/event-manager-plugins/event-manager-plugin'
import { UiCarousel }            from './carousel'
import { UiCarouselContent }     from './carousel-content'

describe('UiCarouselContent', () => {
  let component: UiCarouselContent
  let fixture: ComponentFixture<UiCarouselContent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiCarouselContent],
      providers: [
        UiCarousel,
        {
          provide: EVENT_MANAGER_PLUGINS,
          useClass: UiEventManagerPlugin,
          multi: true,
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(UiCarouselContent)
    component = fixture.componentInstance
  })

  it('should create component', () => {
    expect(component).toBeTruthy()
  })
})
