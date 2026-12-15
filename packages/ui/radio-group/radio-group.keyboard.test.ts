import { Directionality }          from '@angular/cdk/bidi'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { signal }                  from '@angular/core'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
import { Subject }                 from 'rxjs'
// --------------------------------------------------------
import { UiRadio }                 from './radio-group'
import { UiRadioGroup }            from './radio-group'

@Component({
  imports: [UiRadioGroup, UiRadio],
  template: `
    <ui-radio-group [(value)]="selected">
      <button ui-radio value="a">A</button>
      <button ui-radio value="b">B</button>
      <button ui-radio value="c" [disabled]="true">C</button>
      <button ui-radio value="d">D</button>
    </ui-radio-group>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class HostComponent {
  readonly selected = signal<unknown>('a')
}

function setup(direction: 'ltr' | 'rtl') {
  TestBed.configureTestingModule({
    imports: [HostComponent],
    providers: [
      {
        provide: Directionality,
        useValue: { value: direction, valueSignal: signal(direction), change: new Subject() },
      },
    ],
  })
  const fixture = TestBed.createComponent(HostComponent)
  fixture.detectChanges()
  const radios: HTMLButtonElement[] = fixture.debugElement
    .queryAll(By.css('button[role="radio"]'))
    .map(item => item.nativeElement)
  const press = (index: number, key: string) => {
    radios[index].dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    fixture.detectChanges()
  }
  return { fixture, radios, press }
}

describe('UiRadioGroup keyboard navigation', () => {
  it('ArrowRight goes to the next radio and ArrowLeft to the previous one in LTR', () => {
    const { fixture, press } = setup('ltr')

    press(0, 'ArrowRight')
    expect(fixture.componentInstance.selected()).toBe('b')
    press(1, 'ArrowLeft')
    expect(fixture.componentInstance.selected()).toBe('a')
  })

  it('mirrors ArrowLeft/ArrowRight in RTL', () => {
    const { fixture, press } = setup('rtl')

    press(0, 'ArrowLeft')
    expect(fixture.componentInstance.selected()).toBe('b')
    press(1, 'ArrowRight')
    expect(fixture.componentInstance.selected()).toBe('a')
  })

  it('keeps ArrowDown/ArrowUp direction independent, skips disabled radios and wraps', () => {
    const { fixture, press } = setup('rtl')

    press(0, 'ArrowDown')
    expect(fixture.componentInstance.selected()).toBe('b')
    press(1, 'ArrowDown')
    expect(fixture.componentInstance.selected()).toBe('d')
    press(3, 'ArrowDown')
    expect(fixture.componentInstance.selected()).toBe('a')
    press(0, 'ArrowUp')
    expect(fixture.componentInstance.selected()).toBe('d')
  })
})
