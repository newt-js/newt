import { Directionality }          from '@angular/cdk/bidi'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { TemplateRef }        from '@angular/core'
import { signal }                  from '@angular/core'
import { viewChild }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { fakeAsync }               from '@angular/core/testing'
import { flush }                   from '@angular/core/testing'
import { tick }                    from '@angular/core/testing'
import { FormControl }             from '@angular/forms'
import { ReactiveFormsModule }     from '@angular/forms'
import { By }                      from '@angular/platform-browser'
import { EVENT_MANAGER_PLUGINS }   from '@angular/platform-browser'
import { UiEventManagerPlugin }    from '@newt-js/ui/core'
import { UiDialogService }         from '@newt-js/ui/dialog'
import { UiDrawerService }         from '@newt-js/ui/drawer'
import { UiSheetService }          from '@newt-js/ui/sheet'
import { Subject }                 from 'rxjs'
// --------------------------------------------------------
import { UiSelect }                from './select'
import { UiSelectItem }            from './select-item'
import { UiSelectImports }         from './select.imports'

@Component({
  imports: [UiSelect, UiSelectItem],
  template: `
    <ui-select
      [(value)]="value"
      [label]="label()"
      [placeholder]="placeholder()"
      [disabled]="disabled()"
      [invalid]="invalid()"
      [position]="position()"
    >
      <ui-select-item value="option1">Option 1</ui-select-item>
      <ui-select-item value="option2">Option 2</ui-select-item>
      <ui-select-item value="option3">Option 3</ui-select-item>
    </ui-select>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostComponent {
  readonly value = signal('')
  readonly label = signal('')
  readonly placeholder = signal('Select an option...')
  readonly disabled = signal(false)
  readonly invalid = signal(false)
  readonly position = signal<'item-aligned' | 'popper'>('item-aligned')
}

@Component({
  imports: [UiSelect, UiSelectItem, ReactiveFormsModule],
  template: `
    <ui-select [formControl]="control" (valueChange)="changes.push($event)">
      <ui-select-item value="apple">Apple</ui-select-item>
      <ui-select-item value="banana">Banana</ui-select-item>
      <ui-select-item value="orange">Orange</ui-select-item>
    </ui-select>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostWithFormControlComponent {
  control = new FormControl('')
  readonly changes: (string | string[])[] = []
}

@Component({
  imports: [UiSelectImports],
  template: `
    <ui-select
      class="w-64"
      [(value)]="value"
      [position]="position()"
      (valueChange)="valueChanges.push($event)"
    >
      <ui-select-item value="apple">Apple</ui-select-item>
      <ui-select-item value="banana">Banana</ui-select-item>
    </ui-select>
    <ui-select class="w-48" size="sm">
      <ui-select-item value="apple">Apple</ui-select-item>
    </ui-select>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestApiHostComponent {
  readonly value = signal<string | string[]>('')
  readonly position = signal<'item-aligned' | 'popper'>('item-aligned')
  readonly valueChanges: Array<string | string[]> = []
}

describe('UiSelect', () => {
  describe('basic functionality', () => {
    let component: UiSelect
    let fixture: ComponentFixture<UiSelect>

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [TestHostComponent, UiSelectItem],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      }).compileComponents()

      fixture = TestBed.createComponent(UiSelect)
      component = fixture.componentInstance
      fixture.detectChanges()
    })

    afterEach(() => {
      TestBed.resetTestingModule()
    })

    it('should create', () => {
      expect(component).toBeTruthy()
    })

    it('should initialize with default values', () => {
      expect(component.value()).toBe('')
      expect(component.placeholder()).toBe('Select an option...')
      expect(component.position()).toBe('item-aligned')
      expect(component.disabled()).toBe(false)
    })

    describe('keyboard navigation', () => {
      it('should open dropdown on Enter key', fakeAsync(() => {
        const event = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter' })
        jest.spyOn(event, 'preventDefault')

        fixture.debugElement.nativeElement.dispatchEvent(event)
        flush()
        fixture.detectChanges()

        expect(event.preventDefault).toHaveBeenCalled()
        expect(component.isOpen()).toBeTruthy()
      }))

      it('should open dropdown on Space key', fakeAsync(() => {
        const event = new KeyboardEvent('keydown', { key: ' ' })
        jest.spyOn(event, 'preventDefault')

        fixture.debugElement.nativeElement.dispatchEvent(event)
        flush()
        fixture.detectChanges()

        expect(event.preventDefault).toHaveBeenCalled()
        expect(component.isOpen()).toBeTruthy()
      }))

      it('should close dropdown on Escape key and stop propagation', fakeAsync(() => {
        const event = new KeyboardEvent('keydown', { key: 'Escape' })
        jest.spyOn(event, 'preventDefault')
        jest.spyOn(event, 'stopPropagation')

        component.toggle()
        fixture.debugElement.nativeElement.dispatchEvent(event)
        flush()
        fixture.detectChanges()

        expect(event.preventDefault).toHaveBeenCalled()
        expect(event.stopPropagation).toHaveBeenCalled()
        expect(component.isOpen()).toBeFalsy()
      }))

      it('should stop propagation on Escape key during dropdown keydown', fakeAsync(() => {
        component.toggle()
        flush()
        fixture.detectChanges()

        const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
        jest.spyOn(event, 'stopPropagation')

        component.onDropdownKeydown(event)
        flush()
        fixture.detectChanges()

        expect(event.stopPropagation).toHaveBeenCalled()
        expect(component.isOpen()).toBeFalsy()
      }))
    })
  })

  describe('with host component', () => {
    let hostComponent: TestHostComponent
    let hostFixture: ComponentFixture<TestHostComponent>
    let selectComponent: UiSelect

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [TestHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      }).compileComponents()

      hostFixture = TestBed.createComponent(TestHostComponent)
      hostComponent = hostFixture.componentInstance

      hostFixture.detectChanges()
      await hostFixture.whenStable()

      selectComponent = hostFixture.debugElement.children[0].componentInstance as UiSelect

      // A second pass reads the projected items.
      hostFixture.detectChanges()
      await hostFixture.whenStable()
    })

    afterEach(() => {
      TestBed.resetTestingModule()
    })

    it('should handle component functionality without selectItems', () => {
      expect(selectComponent.value).toBeDefined()
      expect(selectComponent.selectedLabels).toBeDefined()
    })

    it('should update selectedLabel when value changes', () => {
      hostComponent.value.set('option2')
      hostFixture.detectChanges()

      expect(selectComponent.value()).toBe('option2')

      // The label falls back to the value until the items are read.
      const [label] = selectComponent.selectedLabels()
      expect(['option2', 'Option 2']).toContain(label)
    })

    it('should use manual label when provided', () => {
      hostComponent.value.set('option1')
      hostComponent.label.set('Custom Label')
      hostFixture.detectChanges()

      expect(selectComponent.value()).toBe('option1')
      expect(selectComponent.selectedLabels()[0]).toBe('Custom Label')
    })

    it('should respect disabled state', () => {
      hostComponent.disabled.set(true)
      hostFixture.detectChanges()

      const button = hostFixture.nativeElement.querySelector('button')
      expect(button.disabled).toBe(true)
    })

    it('reflects invalid state on host and trigger', () => {
      hostComponent.invalid.set(true)
      hostFixture.detectChanges()

      const selectElement = hostFixture.debugElement.query(By.directive(UiSelect)).nativeElement
      const button = hostFixture.nativeElement.querySelector('button')
      expect(selectElement).toHaveAttribute('data-slot', 'select')
      expect(selectElement).toHaveAttribute('data-invalid', '')
      expect(button).toHaveAttribute('aria-invalid', 'true')
    })

    it('should display placeholder when no value is selected', () => {
      const button = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement
      expect(button.textContent).toContain('Select an option...')
      expect(button).toHaveAttribute('aria-label', 'Select an option...')
    })

    it('should update placeholder text', () => {
      hostComponent.placeholder.set('Choose a value')
      hostFixture.detectChanges()

      const button = hostFixture.nativeElement.querySelector('button > span')
      expect(button.textContent).toContain('Choose a value')
      expect(hostFixture.nativeElement.querySelector('button')).toHaveAttribute('aria-label', 'Choose a value')
    })

    it('uses popper positioning when position is set to popper', fakeAsync(() => {
      hostComponent.position.set('popper')
      hostFixture.detectChanges()
      const selectElement = hostFixture.debugElement.query(By.directive(UiSelect))
        .nativeElement as HTMLElement
      Object.defineProperty(selectElement, 'offsetWidth', { configurable: true, value: 240 })
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement
      Object.defineProperty(trigger, 'offsetHeight', { configurable: true, value: 36 })

      trigger.click()
      flush()
      hostFixture.detectChanges()

      const overlayPane = document.querySelector('.cdk-overlay-pane') as HTMLElement
      const content = overlayPane.querySelector('[data-slot="select-content"]') as HTMLElement
      const viewport = content.querySelector('[data-slot="select-viewport"]') as HTMLElement
      expect(content).toHaveAttribute('role', 'listbox')
      expect(content.style.getPropertyValue('--ui-select-trigger-width')).toBe('240px')
      expect(content.style.getPropertyValue('--ui-select-trigger-height')).toBe('36px')
      expect(content).toHaveAttribute('data-position', 'popper')
      expect(content).not.toHaveAttribute('data-align-trigger')
      expect(content).toHaveClass('w-full')
      expect(viewport).toHaveAttribute('role', 'presentation')
      expect(viewport).toHaveClass('p-1')
      expect(viewport).toHaveAttribute('data-position', 'popper')
      expect(viewport).toHaveClass('box-border')
      expect(viewport).toHaveClass('min-h-0')
      expect(overlayPane.style.minWidth).toBe('240px')
    }))

    it('focuses and highlights the selected item when opened', fakeAsync(() => {
      hostComponent.value.set('option2')
      hostFixture.detectChanges()
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement

      trigger.click()
      flush()
      hostFixture.detectChanges()
      flush()

      const selectedItem = document.querySelector(
        '[data-slot="select-content"] ui-select-item[value="option2"]',
      ) as HTMLElement
      expect(selectedItem).toHaveAttribute('data-selected', '')
      expect(selectedItem).toHaveAttribute('data-highlighted', '')
      expect(selectedItem.className).toContain('data-highlighted:bg-accent')
      expect(selectedItem.className).not.toContain('data-selected:bg-accent')
      expect(selectedItem.className).not.toContain('data-selected:text-accent-foreground')
      expect(document.activeElement).toBe(selectedItem)
    }))

    it('focuses trigger after selecting an item in single mode', fakeAsync(() => {
      const selectElement = hostFixture.debugElement.query(By.directive(UiSelect))
        .nativeElement as HTMLElement
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement
      trigger.focus()

      trigger.click()
      flush()
      hostFixture.detectChanges()
      flush()
      const selectedItem = document.querySelector(
        '[data-slot="select-content"] ui-select-item[value="option2"]',
      ) as HTMLElement
      selectedItem.click()
      flush()
      hostFixture.detectChanges()

      expect(hostComponent.value()).toBe('option2')
      expect(selectElement).not.toHaveAttribute('data-active')
      expect(document.activeElement).toBe(trigger)
    }))

    it('focuses trigger after selecting an item via keyboard (Enter) in single mode', fakeAsync(() => {
      const selectElement = hostFixture.debugElement.query(By.directive(UiSelect))
        .nativeElement as HTMLElement
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement
      trigger.focus()

      trigger.click()
      flush()
      hostFixture.detectChanges()
      flush()

      const listbox = document.querySelector('[role="listbox"]') as HTMLElement
      expect(listbox).toBeTruthy()

      listbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      hostFixture.detectChanges()
      listbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      flush()
      hostFixture.detectChanges()

      expect(hostComponent.value()).toBe('option2')
      expect(selectElement).not.toHaveAttribute('data-active')
      expect(document.activeElement).toBe(trigger)
    }))

    it('delegates focus to trigger button without opening dropdown when host receives focus', () => {
      const selectElement = hostFixture.debugElement.query(By.directive(UiSelect))
        .nativeElement as HTMLElement
      const selectInstance = hostFixture.debugElement.query(By.directive(UiSelect))
        .componentInstance as UiSelect
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement
      const buttonSpy = jest.spyOn(trigger, 'focus')

      expect(selectInstance.isOpen()).toBe(false)

      selectElement.dispatchEvent(new FocusEvent('focus'))
      hostFixture.detectChanges()

      expect(buttonSpy).toHaveBeenCalledTimes(1)
      expect(selectInstance.isOpen()).toBe(false)
    })
  })

  describe('with FormControl', () => {
    let hostComponent: TestHostWithFormControlComponent
    let hostFixture: ComponentFixture<TestHostWithFormControlComponent>
    let selectComponent: UiSelect

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [TestHostWithFormControlComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      }).compileComponents()

      hostFixture = TestBed.createComponent(TestHostWithFormControlComponent)
      hostComponent = hostFixture.componentInstance

      hostFixture.detectChanges()
      await hostFixture.whenStable()

      selectComponent = hostFixture.debugElement.children[0].componentInstance as UiSelect

      // A second pass reads the projected items.
      hostFixture.detectChanges()
      await hostFixture.whenStable()
    })

    afterEach(() => {
      TestBed.resetTestingModule()
    })

    it('emits nothing on a form write, and valueChange once on a pick', () => {
      hostComponent.control.setValue('banana')
      hostFixture.detectChanges()
      expect(hostComponent.changes).toEqual([])

      selectComponent.selectItem('orange', 'Orange')
      hostFixture.detectChanges()
      expect(hostComponent.changes).toEqual(['orange'])
    })

    it('should work with reactive forms', () => {
      hostComponent.control.setValue('banana')
      hostFixture.detectChanges()

      expect(selectComponent['current']()).toBe('banana')

      // The label falls back to the value until the items are read.
      const [label] = selectComponent.selectedLabels()
      expect(['banana', 'Banana']).toContain(label)
    })

    it('should update form control when selection changes', () => {
      selectComponent.selectItem('orange', 'Orange')
      hostFixture.detectChanges()

      expect(hostComponent.control.value).toBe('orange')
    })

    it('should call onChange when value changes', () => {
      const onChangeSpy = jest.fn()
      selectComponent.registerOnChange(onChangeSpy)

      selectComponent.selectItem('apple', 'Apple')

      expect(onChangeSpy).toHaveBeenCalledWith('apple')
    })

    it('should call onTouched when dropdown closes', fakeAsync(() => {
      const onTouchedSpy = jest.fn()
      selectComponent.registerOnTouched(onTouchedSpy)

      selectComponent.toggle() // open
      flush()
      selectComponent.toggle() // close

      expect(onTouchedSpy).toHaveBeenCalled()
    }))

    it('should disable component when FormControl is disabled', () => {
      hostComponent.control.disable()
      hostFixture.detectChanges()

      const button = hostFixture.nativeElement.querySelector('button')
      expect(button.disabled).toBe(true)
    })

    it('should enable component when FormControl is enabled after being disabled', () => {
      hostComponent.control.disable()
      hostFixture.detectChanges()

      hostComponent.control.enable()
      hostFixture.detectChanges()

      const button = hostFixture.nativeElement.querySelector('button')
      expect(button.disabled).toBe(false)
    })
  })

  describe('documented API inputs and outputs', () => {
    let hostComponent: TestApiHostComponent
    let hostFixture: ComponentFixture<TestApiHostComponent>
    let selectComponent: UiSelect

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [TestApiHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      }).compileComponents()

      hostFixture = TestBed.createComponent(TestApiHostComponent)
      hostComponent = hostFixture.componentInstance
      hostFixture.detectChanges()
      await hostFixture.whenStable()

      selectComponent = hostFixture.debugElement.query(By.directive(UiSelect)).componentInstance
    })

    afterEach(() => {
      TestBed.resetTestingModule()
    })

    it('applies class input to the public DOM', () => {
      hostFixture.detectChanges()

      const selectElement = hostFixture.debugElement.query(By.directive(UiSelect))
        .nativeElement as HTMLElement
      const trigger = hostFixture.nativeElement.querySelector('[data-slot="select-trigger"]') as HTMLElement
      expect(selectElement).toHaveClass('w-64')
      expect(selectElement).not.toHaveAttribute('dir')
      expect(trigger).toHaveAttribute('data-size', 'default')
    })

    it('renders data-size from size so a style can size the trigger', () => {
      hostFixture.detectChanges()

      const triggers = hostFixture.nativeElement.querySelectorAll(
        '[data-slot="select-trigger"]',
      ) as NodeListOf<HTMLElement>
      expect(triggers[0]).toHaveAttribute('data-size', 'default')
      expect(triggers[1]).toHaveAttribute('data-size', 'sm')
    })

    it('applies popper positioning attributes and trigger min-width sizing when opened', fakeAsync(() => {
      hostComponent.position.set('popper')
      hostFixture.detectChanges()
      const selectElement = hostFixture.debugElement.query(By.directive(UiSelect))
        .nativeElement as HTMLElement
      Object.defineProperty(selectElement, 'offsetWidth', { configurable: true, value: 220 })
      const trigger = hostFixture.nativeElement.querySelector('[data-slot="select-trigger"]') as HTMLButtonElement
      Object.defineProperty(trigger, 'offsetHeight', { configurable: true, value: 40 })

      trigger.click()
      flush()
      hostFixture.detectChanges()

      const overlayPane = document.querySelector('.cdk-overlay-pane') as HTMLElement
      const content = overlayPane.querySelector('[data-slot="select-content"]') as HTMLElement
      const viewport = content.querySelector('[data-slot="select-viewport"]') as HTMLElement
      expect(content).toHaveAttribute('data-position', 'popper')
      expect(content).not.toHaveAttribute('data-align-trigger')
      expect(viewport).toHaveAttribute('data-position', 'popper')
      expect(viewport.className).toContain('min-w-(--ui-select-trigger-width)')
      expect(overlayPane.style.minWidth).toBe('220px')
    }))

    /** Opens an item-aligned select with a trigger stubbed at `triggerTop` in the viewport. */
    function openItemAlignedAt(triggerTop: number): { content: HTMLElement, offsets: Array<number | undefined> } {
      hostComponent.value.set('banana')
      hostFixture.detectChanges()
      const selectElement = hostFixture.debugElement.query(By.directive(UiSelect))
        .nativeElement as HTMLElement
      Object.defineProperty(selectElement, 'offsetWidth', { configurable: true, value: 220 })
      const trigger = hostFixture.nativeElement.querySelector('[data-slot="select-trigger"]') as HTMLButtonElement
      Object.defineProperty(trigger, 'offsetHeight', { configurable: true, value: 36 })
      trigger.getBoundingClientRect = () =>
        ({ top: triggerTop, bottom: triggerTop + 36, height: 36 }) as unknown as DOMRect

      trigger.click()
      const content = document.querySelector('[data-slot="select-content"]') as HTMLElement
      const selectedItem = content.querySelector('ui-select-item[value="banana"]') as HTMLElement
      Object.defineProperty(content, 'offsetHeight', { configurable: true, value: 96 })
      Object.defineProperty(selectedItem, 'offsetTop', { configurable: true, value: 36 })
      Object.defineProperty(selectedItem, 'offsetHeight', { configurable: true, value: 32 })
      flush()
      hostFixture.detectChanges()
      flush()

      const overlayRef = selectComponent['overlayRef'] as unknown as {
        _positionStrategy: { positions: Array<{ offsetY?: number }> }
      }
      return { content, offsets: overlayRef._positionStrategy.positions.map(position => position.offsetY) }
    }

    it('offsets item-aligned content so the selected option sits over the trigger', fakeAsync(() => {
      const { content, offsets } = openItemAlignedAt(200)

      expect(content).toHaveAttribute('data-position', 'item-aligned')
      expect(content).toHaveAttribute('data-align-trigger', 'true')
      expect(offsets[0]).toBe(-70)
      expect(offsets[1]).toBe(62)
    }))

    it('falls back to anchored positioning when item alignment would leave the viewport', fakeAsync(() => {
      // Aligning the item would put the content bottom past the viewport, covering the trigger.
      const { offsets } = openItemAlignedAt(window.innerHeight - 40)

      expect(offsets[0]).toBe(4)
      expect(offsets[1]).toBe(-4)
    }))

    it('emits valueChange with the selected value', () => {
      selectComponent.selectItem('banana', 'Banana')
      hostFixture.detectChanges()

      expect(hostComponent.value()).toBe('banana')
      expect(hostComponent.valueChanges).toEqual(['banana'])
      expect(hostFixture.nativeElement.querySelector('[data-slot="select-trigger"]')).toHaveAttribute(
        'aria-label',
        'Banana',
      )
    })
  })

  describe('signal reactivity', () => {
    let hostComponent: TestHostComponent
    let hostFixture: ComponentFixture<TestHostComponent>
    let selectComponent: UiSelect

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [TestHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      }).compileComponents()

      hostFixture = TestBed.createComponent(TestHostComponent)
      hostComponent = hostFixture.componentInstance

      hostFixture.detectChanges()
      await hostFixture.whenStable()

      selectComponent = hostFixture.debugElement.children[0].componentInstance as UiSelect

      // A second pass reads the projected items.
      hostFixture.detectChanges()
      await hostFixture.whenStable()
    })

    afterEach(() => {
      TestBed.resetTestingModule()
    })

    it('should automatically update label when items change', () => {
      hostComponent.value.set('option1')
      hostFixture.detectChanges()

      // The label falls back to the value until the items are read.
      const [label] = selectComponent.selectedLabels()
      expect(['option1', 'Option 1']).toContain(label)

      expect(selectComponent.value()).toBe('option1')
      expect(['option1', 'Option 1']).toContain(selectComponent.selectedLabels()[0])
    })
  })

  describe('regression: dynamic projected items and effect-driven close', () => {
    @Component({
      imports: [UiSelect, UiSelectItem, ReactiveFormsModule],
      template: `
        <ui-select [formControl]="control">
          @for (item of items(); track item.value) {
            <ui-select-item [value]="item.value">{{ item.label }}</ui-select-item>
          }
        </ui-select>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class DynamicHostComponent {
      readonly items = signal<{ value: string, label: string }[]>([
        { value: 'a', label: 'Alpha' },
        { value: 'b', label: 'Beta' },
        { value: 'c', label: 'Charlie' },
      ])

      readonly control = new FormControl('')
    }

    let hostComponent: DynamicHostComponent
    let hostFixture: ComponentFixture<DynamicHostComponent>
    let selectComponent: UiSelect

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [DynamicHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      }).compileComponents()

      hostFixture = TestBed.createComponent(DynamicHostComponent)
      hostComponent = hostFixture.componentInstance
      hostFixture.detectChanges()
      await hostFixture.whenStable()

      selectComponent = hostFixture.debugElement.query(By.directive(UiSelect)).componentInstance
      hostFixture.detectChanges()
      await hostFixture.whenStable()
    })

    afterEach(() => {
      TestBed.resetTestingModule()
    })

    it('picks up new projected items after @for collection mutation', fakeAsync(() => {
      expect(selectComponent.selectItems().length).toBe(3)

      hostComponent.items.update(items => [...items, { value: 'd', label: 'Delta' }])
      hostFixture.detectChanges()
      flush()

      expect(selectComponent.selectItems().length).toBe(4)
      expect(selectComponent.selectItems()[3].value()).toBe('d')
    }))

    it('preserves selection after adding new projected items', fakeAsync(() => {
      hostComponent.control.setValue('b')
      hostFixture.detectChanges()
      flush()

      expect(selectComponent['current']()).toBe('b')

      hostComponent.items.update(items => [...items, { value: 'd', label: 'Delta' }])
      hostFixture.detectChanges()
      flush()

      expect(selectComponent['current']()).toBe('b')
      expect(selectComponent.selectedLabels()).toContain('Beta')
    }))

    it('closes dropdown via close(false) when isDisabled becomes true while open', fakeAsync(() => {
      const selectElement = hostFixture.debugElement.query(By.directive(UiSelect))
        .nativeElement as HTMLElement
      const onTouchedSpy = jest.fn()
      selectComponent.registerOnTouched(onTouchedSpy)

      selectComponent.toggle()
      flush()
      hostFixture.detectChanges()

      expect(selectComponent.isOpen()).toBe(true)

      hostComponent.control.disable()
      hostFixture.detectChanges()
      flush()

      expect(selectComponent.isOpen()).toBe(false)
      expect(selectElement).toHaveAttribute('data-disabled')
      expect(onTouchedSpy).not.toHaveBeenCalled()
    }))

    it('propagates CVA onChange after projected item mutation', fakeAsync(() => {
      hostComponent.items.update(items => [...items, { value: 'd', label: 'Delta' }])
      hostFixture.detectChanges()
      flush()

      selectComponent.toggle()
      flush()
      hostFixture.detectChanges()

      expect(selectComponent.isOpen()).toBe(true)

      const overlayElement = selectComponent['overlayRef']?.overlayElement
      const deltaItem = overlayElement?.querySelector<HTMLElement>('ui-select-item[value="d"]')
      deltaItem?.click()
      flush()
      hostFixture.detectChanges()

      expect(hostComponent.control.value).toBe('d')
      expect(selectComponent['current']()).toBe('d')
      expect(selectComponent.isOpen()).toBe(false)
    }))

    it('falls back to raw value in selectedLabels when selected item is removed', fakeAsync(() => {
      hostComponent.control.setValue('b')
      hostFixture.detectChanges()
      flush()

      expect(selectComponent.selectedLabels()).toContain('Beta')

      hostComponent.items.update(items => items.filter(i => i.value !== 'b'))
      hostFixture.detectChanges()
      flush()

      expect(selectComponent['current']()).toBe('b')
      expect(selectComponent.selectedLabels()).toEqual(['b'])
    }))
  })

  describe('grouped items', () => {
    @Component({
      imports: [UiSelectImports],
      template: `
        <ui-select [(value)]="value">
          <ui-select-group>
            <ui-select-label>Fruits</ui-select-label>
            <ui-select-item value="apple">Apple</ui-select-item>
            <ui-select-item value="banana">Banana</ui-select-item>
          </ui-select-group>
          <ui-select-separator />
        </ui-select>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class GroupedHostComponent {
      readonly value = signal('')
    }

    it('discovers items projected inside select groups', async () => {
      await TestBed.configureTestingModule({
        imports: [GroupedHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      }).compileComponents()

      const hostFixture = TestBed.createComponent(GroupedHostComponent)
      hostFixture.detectChanges()
      await hostFixture.whenStable()

      const selectComponent = hostFixture.debugElement.query(By.directive(UiSelect)).componentInstance

      expect(selectComponent.selectItems().length).toBe(2)
      expect(selectComponent.selectItems()[0].value()).toBe('apple')

      TestBed.resetTestingModule()
    })

    it('renders separators as block one-pixel elements when opened', async () => {
      await TestBed.configureTestingModule({
        imports: [GroupedHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      }).compileComponents()

      const hostFixture = TestBed.createComponent(GroupedHostComponent)
      hostFixture.detectChanges()
      await hostFixture.whenStable()
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement

      trigger.click()
      hostFixture.detectChanges()
      await hostFixture.whenStable()

      const separator = document.querySelector('[data-slot="select-content"] ui-select-separator') as HTMLElement
      expect(separator).toHaveAttribute('role', 'separator')
      expect(separator).toHaveClass('block')
      expect(separator).toHaveClass('h-px')

      TestBed.resetTestingModule()
    })
  })

  describe('scrollable content', () => {
    @Component({
      imports: [UiSelectImports],
      template: `
        <ui-select [(value)]="value">
          <ui-select-group>
            <ui-select-label>North America</ui-select-label>
            <ui-select-item value="est">Eastern Standard Time</ui-select-item>
            <ui-select-item value="cst">Central Standard Time</ui-select-item>
            <ui-select-item value="mst">Mountain Standard Time</ui-select-item>
            <ui-select-item value="pst">Pacific Standard Time</ui-select-item>
            <ui-select-item value="akst">Alaska Standard Time</ui-select-item>
            <ui-select-item value="hst">Hawaii Standard Time</ui-select-item>
          </ui-select-group>
        </ui-select>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class GroupedScrollableHostComponent {
      readonly value = signal('')
    }

    @Component({
      imports: [UiSelectImports],
      template: `
        <ui-select [(value)]="value">
          <ui-select-item value="est">Eastern Standard Time</ui-select-item>
          <ui-select-item value="cst">Central Standard Time</ui-select-item>
          <ui-select-item value="mst">Mountain Standard Time</ui-select-item>
          <ui-select-item value="pst">Pacific Standard Time</ui-select-item>
          <ui-select-item value="akst">Alaska Standard Time</ui-select-item>
          <ui-select-item value="hst">Hawaii Standard Time</ui-select-item>
        </ui-select>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class ScrollableHostComponent {
      readonly value = signal('')
    }

    it('renders scroll controls for grouped selects when options overflow', fakeAsync(() => {
      TestBed.configureTestingModule({
        imports: [GroupedScrollableHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      })

      const hostFixture = TestBed.createComponent(GroupedScrollableHostComponent)
      hostFixture.detectChanges()
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement

      trigger.click()
      hostFixture.detectChanges()
      const viewport = document.querySelector(
        '[data-slot="select-content"] [data-slot="select-viewport"]',
      ) as HTMLElement
      Object.defineProperty(viewport, 'scrollHeight', { configurable: true, value: 320 })
      Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 120 })
      viewport.dispatchEvent(new Event('scroll'))
      hostFixture.detectChanges()

      const content = document.querySelector('[data-slot="select-content"]') as HTMLElement
      expect(content.querySelector('[data-slot="select-scroll-up-button"]')).toBeNull()
      expect(content.querySelector('[data-slot="select-scroll-down-button"]')).toBeTruthy()

      TestBed.resetTestingModule()
    }))

    it('renders centered scroll buttons for ungrouped selects when options overflow', fakeAsync(() => {
      TestBed.configureTestingModule({
        imports: [ScrollableHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      })

      const hostFixture = TestBed.createComponent(ScrollableHostComponent)
      hostFixture.detectChanges()
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement

      trigger.click()
      hostFixture.detectChanges()
      const viewport = document.querySelector(
        '[data-slot="select-content"] [data-slot="select-viewport"]',
      ) as HTMLElement
      Object.defineProperty(viewport, 'scrollHeight', { configurable: true, value: 320 })
      Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 120 })
      viewport.dispatchEvent(new Event('scroll'))
      hostFixture.detectChanges()

      const content = document.querySelector('[data-slot="select-content"]') as HTMLElement
      const scrollDownButton = content.querySelector('[data-slot="select-scroll-down-button"]') as HTMLElement
      expect(content.querySelector('[data-slot="select-scroll-up-button"]')).toBeNull()
      expect(content).toHaveClass('flex', 'flex-col')
      expect(content).toHaveAttribute('role', 'listbox')
      expect(viewport).toHaveAttribute('role', 'presentation')
      expect(viewport).toHaveClass('flex-1')
      expect(scrollDownButton.tagName.toLowerCase()).toBe('div')
      expect(scrollDownButton).toHaveClass('justify-center', 'bg-popover', 'z-10')
      expect(scrollDownButton).not.toHaveClass('w-full')
      expect(scrollDownButton).not.toHaveClass('text-muted-foreground')
      expect(scrollDownButton.style.flexShrink).toBe('0')
      expect(scrollDownButton).toHaveAttribute('aria-hidden', 'true')

      viewport.scrollTop = 24
      viewport.dispatchEvent(new Event('scroll'))
      hostFixture.detectChanges()

      const scrollUpButton = content.querySelector('[data-slot="select-scroll-up-button"]') as HTMLElement
      expect(scrollUpButton.tagName.toLowerCase()).toBe('div')
      expect(scrollUpButton).toHaveClass('justify-center', 'bg-popover', 'z-10')
      expect(scrollUpButton).toHaveAttribute('aria-hidden', 'true')

      viewport.scrollTop = 200
      viewport.dispatchEvent(new Event('scroll'))
      hostFixture.detectChanges()

      expect(content.querySelector('[data-slot="select-scroll-down-button"]')).toBeNull()

      TestBed.resetTestingModule()
    }))

    it('auto-scrolls ungrouped select content while the pointer is over a scroll control', fakeAsync(() => {
      TestBed.configureTestingModule({
        imports: [ScrollableHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      })

      const hostFixture = TestBed.createComponent(ScrollableHostComponent)
      hostFixture.detectChanges()
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement

      trigger.click()
      hostFixture.detectChanges()
      const viewport = document.querySelector(
        '[data-slot="select-content"] [data-slot="select-viewport"]',
      ) as HTMLElement
      Object.defineProperty(viewport, 'scrollHeight', { configurable: true, value: 320 })
      Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 120 })
      viewport.dispatchEvent(new Event('scroll'))
      hostFixture.detectChanges()

      const content = document.querySelector('[data-slot="select-content"]') as HTMLElement
      const scrollDownButton = content.querySelector('[data-slot="select-scroll-down-button"]') as HTMLElement
      scrollDownButton.dispatchEvent(new Event('pointermove'))
      tick(55)
      hostFixture.detectChanges()

      expect(viewport.scrollTop).toBe(32)

      scrollDownButton.dispatchEvent(new Event('pointerleave'))
      const stoppedScrollTop = viewport.scrollTop
      tick(100)

      expect(viewport.scrollTop).toBe(stoppedScrollTop)

      TestBed.resetTestingModule()
    }))

    it('switches auto-scroll direction when moving between scroll controls', fakeAsync(() => {
      TestBed.configureTestingModule({
        imports: [ScrollableHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      })

      const hostFixture = TestBed.createComponent(ScrollableHostComponent)
      hostFixture.detectChanges()
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement

      trigger.click()
      hostFixture.detectChanges()
      const viewport = document.querySelector(
        '[data-slot="select-content"] [data-slot="select-viewport"]',
      ) as HTMLElement
      Object.defineProperty(viewport, 'scrollHeight', { configurable: true, value: 320 })
      Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 120 })
      viewport.scrollTop = 80
      viewport.dispatchEvent(new Event('scroll'))
      hostFixture.detectChanges()

      const content = document.querySelector('[data-slot="select-content"]') as HTMLElement
      const scrollDownButton = content.querySelector('[data-slot="select-scroll-down-button"]') as HTMLElement
      const scrollUpButton = content.querySelector('[data-slot="select-scroll-up-button"]') as HTMLElement
      scrollDownButton.dispatchEvent(new Event('pointermove'))
      tick(55)
      hostFixture.detectChanges()
      expect(viewport.scrollTop).toBe(112)

      scrollUpButton.dispatchEvent(new Event('pointermove'))
      tick(55)
      hostFixture.detectChanges()

      expect(viewport.scrollTop).toBe(80)

      scrollUpButton.dispatchEvent(new Event('pointerleave'))
      TestBed.resetTestingModule()
    }))

    it('lets wheel scrolling take over from scroll-button auto-scroll', fakeAsync(() => {
      TestBed.configureTestingModule({
        imports: [ScrollableHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      })

      const hostFixture = TestBed.createComponent(ScrollableHostComponent)
      hostFixture.detectChanges()
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement

      trigger.click()
      hostFixture.detectChanges()
      const viewport = document.querySelector(
        '[data-slot="select-content"] [data-slot="select-viewport"]',
      ) as HTMLElement
      Object.defineProperty(viewport, 'scrollHeight', { configurable: true, value: 320 })
      Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 120 })
      viewport.scrollTop = 80
      viewport.dispatchEvent(new Event('scroll'))
      hostFixture.detectChanges()

      const scrollDownButton = document.querySelector(
        '[data-slot="select-content"] [data-slot="select-scroll-down-button"]',
      ) as HTMLElement
      scrollDownButton.dispatchEvent(new Event('pointermove'))
      tick(55)
      hostFixture.detectChanges()
      expect(viewport.scrollTop).toBe(112)

      viewport.dispatchEvent(new Event('wheel', { bubbles: true }))
      viewport.scrollTop = 40
      viewport.dispatchEvent(new Event('scroll'))
      hostFixture.detectChanges()
      tick(100)

      expect(viewport.scrollTop).toBe(40)

      TestBed.resetTestingModule()
    }))

    it('stops scroll-button auto-scroll when it reaches the scroll edge', fakeAsync(() => {
      TestBed.configureTestingModule({
        imports: [ScrollableHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      })

      const hostFixture = TestBed.createComponent(ScrollableHostComponent)
      hostFixture.detectChanges()
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement

      trigger.click()
      hostFixture.detectChanges()
      const viewport = document.querySelector(
        '[data-slot="select-content"] [data-slot="select-viewport"]',
      ) as HTMLElement
      Object.defineProperty(viewport, 'scrollHeight', { configurable: true, value: 320 })
      Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 120 })
      viewport.scrollTop = 190
      viewport.dispatchEvent(new Event('scroll'))
      hostFixture.detectChanges()

      const scrollDownButton = document.querySelector(
        '[data-slot="select-content"] [data-slot="select-scroll-down-button"]',
      ) as HTMLElement
      scrollDownButton.dispatchEvent(new Event('pointermove'))
      tick(55)
      hostFixture.detectChanges()
      expect(viewport.scrollTop).toBe(200)

      viewport.scrollTop = 160
      viewport.dispatchEvent(new Event('scroll'))
      hostFixture.detectChanges()
      tick(100)

      expect(viewport.scrollTop).toBe(160)

      TestBed.resetTestingModule()
    }))

    it('clears item highlight when moving over a scroll control like Radix', fakeAsync(() => {
      TestBed.configureTestingModule({
        imports: [ScrollableHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      })

      const hostFixture = TestBed.createComponent(ScrollableHostComponent)
      hostFixture.componentInstance.value.set('cst')
      hostFixture.detectChanges()
      const trigger = hostFixture.nativeElement.querySelector('button') as HTMLButtonElement

      trigger.click()
      flush()
      hostFixture.detectChanges()
      const selectedItem = document.querySelector(
        '[data-slot="select-content"] ui-select-item[value="cst"]',
      ) as HTMLElement
      const viewport = document.querySelector(
        '[data-slot="select-content"] [data-slot="select-viewport"]',
      ) as HTMLElement
      Object.defineProperty(viewport, 'scrollHeight', { configurable: true, value: 320 })
      Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 120 })
      viewport.dispatchEvent(new Event('scroll'))
      hostFixture.detectChanges()
      expect(selectedItem).toHaveAttribute('data-highlighted', '')

      const scrollDownButton = document.querySelector(
        '[data-slot="select-content"] [data-slot="select-scroll-down-button"]',
      ) as HTMLElement
      scrollDownButton.dispatchEvent(new Event('pointermove'))
      hostFixture.detectChanges()

      expect(selectedItem).not.toHaveAttribute('data-highlighted')
      expect(document.activeElement).toBe(document.querySelector('[data-slot="select-content"]'))

      TestBed.resetTestingModule()
    }))
  })

  describe('Multiselect mode', () => {
    @Component({
      imports: [UiSelect, UiSelectItem],
      template: `
        <ui-select
          [(value)]="value"
          [label]="label()"
          [placeholder]="placeholder()"
          [disabled]="disabled()"
          [multiple]="true"
          [maxLabelCount]="labelsLimit"
          (valueChange)="valueChanges.push($event)"
        >
          <ui-select-item value="option1">OptionOne</ui-select-item>
          <ui-select-item value="option2">OptionTwo</ui-select-item>
          <ui-select-item value="option3">OptionThree</ui-select-item>
          <ui-select-item value="option4">OptionFour</ui-select-item>
        </ui-select>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestMultiselectHostComponent {
      readonly value = signal<string[]>([])
      readonly label = signal('')
      readonly placeholder = signal('Select an option...')
      readonly disabled = signal(false)
      readonly valueChanges: Array<string | string[]> = []
      labelsLimit = 0
    }

    let hostComponent: TestMultiselectHostComponent
    let hostFixture: ComponentFixture<TestMultiselectHostComponent>
    let selectComponent: UiSelect

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [TestMultiselectHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      }).compileComponents()

      hostFixture = TestBed.createComponent(TestMultiselectHostComponent)
      hostComponent = hostFixture.componentInstance

      hostFixture.detectChanges()
      await hostFixture.whenStable()

      selectComponent = hostFixture.debugElement.query(By.directive(UiSelect)).componentInstance

      // A second pass reads the projected items.
      hostFixture.detectChanges()
      await hostFixture.whenStable()
    })

    afterEach(() => {
      TestBed.resetTestingModule()
    })

    it('should create component', () => {
      expect(hostComponent).toBeTruthy()
      expect(selectComponent).toBeTruthy()
      expect(selectComponent.multiple).toBeTruthy()
    })

    it('select two items', () => {
      hostComponent.labelsLimit = 2
      hostFixture.detectChanges()

      selectComponent.selectItem('option1', 'OptionOne')
      selectComponent.selectItem('option4', 'OptionFour')

      expect(hostComponent.value().length).toBe(2)
      expect(selectComponent.selectedLabels()).toEqual(['OptionOne', 'OptionFour'])
    })

    it('select three items', () => {
      hostComponent.labelsLimit = 2
      hostFixture.detectChanges()

      selectComponent.selectItem('option1', 'OptionOne')
      selectComponent.selectItem('option3', 'OptionThree')
      selectComponent.selectItem('option4', 'OptionFour')

      expect(hostComponent.value().length).toBe(3)
      expect(selectComponent.selectedLabels()).toEqual(['OptionOne', 'OptionThree', '1 more item selected'])
    })

    it('keeps wrapped selected labels inside the trigger container', () => {
      hostComponent.labelsLimit = 3
      hostFixture.detectChanges()

      selectComponent.selectItem('option1', 'OptionOne')
      selectComponent.selectItem('option2', 'OptionTwo')
      selectComponent.selectItem('option3', 'OptionThree')
      selectComponent.selectItem('option4', 'OptionFour')
      hostFixture.detectChanges()

      const trigger = hostFixture.nativeElement.querySelector('[data-slot="select-trigger"]') as HTMLElement
      const valueSlot = trigger.querySelector('[data-slot="select-value"]') as HTMLElement
      expect(trigger).toHaveClass('h-auto')
      expect(trigger).toHaveClass('data-[size=default]:min-h-8')
      expect(trigger).toHaveClass('py-1')
      expect(valueSlot).toHaveClass('flex-wrap')
      expect(valueSlot).toHaveClass('overflow-visible')
      expect(trigger.className).not.toContain('line-clamp-1')
      expect(trigger.querySelectorAll('ui-badge').length).toBe(4)
    })

    it('should handle multiple deselects correctly', () => {
      selectComponent.selectItem('option1', 'OptionOne')
      selectComponent.selectItem('option2', 'OptionTwo')
      selectComponent.selectItem('option3', 'OptionThree')
      selectComponent.selectItem('option2', 'OptionTwo')

      expect(hostComponent.value().length).toBe(2)
      expect(selectComponent.selectedLabels()).toEqual(['OptionOne', 'OptionThree'])
    })

    it('should handle multiple selects correctly', () => {
      selectComponent.selectItem('option1', 'OptionOne')
      selectComponent.selectItem('option2', 'OptionTwo')
      selectComponent.selectItem('option4', 'OptionFour')

      expect(hostComponent.value().length).toBe(3)
      expect(selectComponent.selectedLabels()).toEqual(['OptionOne', 'OptionTwo', 'OptionFour'])
    })

    it('emits the full selected value array through ControlValueAccessor', () => {
      const onChangeSpy = jest.fn()
      selectComponent.registerOnChange(onChangeSpy)

      selectComponent.selectItem('option1', 'OptionOne')

      expect(onChangeSpy).toHaveBeenCalledWith(['option1'])
    })

    it('emits selected value arrays through valueChange', () => {
      selectComponent.selectItem('option1', 'OptionOne')
      selectComponent.selectItem('option3', 'OptionThree')

      expect(hostComponent.valueChanges).toEqual([['option1'], ['option1', 'option3']])
    })

    it('emits arrays with no value bound and no form', () => {
      const fixture = TestBed.createComponent(UiSelect)
      fixture.componentRef.setInput('multiple', true)
      fixture.detectChanges()
      const emitted: Array<string | string[]> = []
      fixture.componentInstance.valueChange.subscribe(value => emitted.push(value))

      fixture.componentInstance.selectItem('option1', 'OptionOne')
      fixture.componentInstance.selectItem('option3', 'OptionThree')

      expect(emitted).toEqual([['option1'], ['option1', 'option3']])
    })
  })

  describe('regression: Escape bubbling to enclosing overlays', () => {
    @Component({
      imports: [UiSelect, UiSelectItem],
      template: `
        <ng-template #overlayTemplate>
          <ui-select placeholder="Choose item">
            <ui-select-item value="apple">Apple</ui-select-item>
            <ui-select-item value="banana">Banana</ui-select-item>
          </ui-select>
        </ng-template>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class OverlayWithSelectHostComponent {
      readonly overlayTemplate = viewChild.required<TemplateRef<void>>('overlayTemplate')
    }

    let fixture: ComponentFixture<OverlayWithSelectHostComponent>
    let drawerService: UiDrawerService
    let dialogService: UiDialogService
    let sheetService: UiSheetService

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [OverlayWithSelectHostComponent],
        providers: [
          {
            provide: EVENT_MANAGER_PLUGINS,
            useClass: UiEventManagerPlugin,
            multi: true,
          },
        ],
      }).compileComponents()

      fixture = TestBed.createComponent(OverlayWithSelectHostComponent)
      drawerService = TestBed.inject(UiDrawerService)
      dialogService = TestBed.inject(UiDialogService)
      sheetService = TestBed.inject(UiSheetService)
      fixture.detectChanges()
    })

    afterEach(() => {
      document.querySelectorAll('.cdk-overlay-container').forEach(n => n.remove())
    })

    it('pressing Escape in an open ui-select should only close select, not parent ui-drawer', async () => {
      const drawerRef = drawerService.create({
        content: fixture.componentInstance.overlayTemplate(),
      })
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      const trigger = document.querySelector('[data-slot="select-trigger"]') as HTMLButtonElement
      expect(trigger).toBeTruthy()
      expect(drawerRef.isClosing()).toBe(false)

      trigger.click()
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      const listbox = document.querySelector('[role="listbox"]') as HTMLElement
      expect(listbox).toBeTruthy()

      listbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      expect(document.querySelector('[role="listbox"]')).toBeFalsy()
      expect(drawerRef.isClosing()).toBe(false)

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      expect(drawerRef.isClosing()).toBe(true)
    })

    it('pressing Escape in an open ui-select should only close select, not parent ui-dialog', async () => {
      const dialogRef = dialogService.create({
        content: fixture.componentInstance.overlayTemplate(),
      })
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      const trigger = document.querySelector('[data-slot="select-trigger"]') as HTMLButtonElement
      expect(trigger).toBeTruthy()
      expect(dialogRef.isClosing()).toBe(false)

      trigger.click()
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      const listbox = document.querySelector('[role="listbox"]') as HTMLElement
      expect(listbox).toBeTruthy()

      listbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      expect(document.querySelector('[role="listbox"]')).toBeFalsy()
      expect(dialogRef.isClosing()).toBe(false)

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      expect(dialogRef.isClosing()).toBe(true)
    })

    it('pressing Escape in an open ui-select should only close select, not parent ui-sheet', async () => {
      const sheetRef = sheetService.create({
        content: fixture.componentInstance.overlayTemplate(),
      })
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      const trigger = document.querySelector('[data-slot="select-trigger"]') as HTMLButtonElement
      expect(trigger).toBeTruthy()
      expect(sheetRef.isClosing()).toBe(false)

      trigger.click()
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      const listbox = document.querySelector('[role="listbox"]') as HTMLElement
      expect(listbox).toBeTruthy()

      listbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      expect(document.querySelector('[role="listbox"]')).toBeFalsy()
      expect(sheetRef.isClosing()).toBe(false)

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      expect(sheetRef.isClosing()).toBe(true)
    })

    it('selecting an item in single mode inside a ui-drawer keeps drawer open and returns focus to trigger', async () => {
      const drawerRef = drawerService.create({
        content: fixture.componentInstance.overlayTemplate(),
      })
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      const trigger = document.querySelector('[data-slot="select-trigger"]') as HTMLButtonElement
      expect(trigger).toBeTruthy()
      expect(drawerRef.isClosing()).toBe(false)

      trigger.click()
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      const listbox = document.querySelector('[role="listbox"]') as HTMLElement
      expect(listbox).toBeTruthy()

      const option = document.querySelector('[data-slot="select-content"] ui-select-item[value="apple"]') as HTMLElement
      expect(option).toBeTruthy()
      option.click()
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      expect(document.querySelector('[role="listbox"]')).toBeFalsy()
      expect(drawerRef.isClosing()).toBe(false)
      expect(document.activeElement).toBe(trigger)
    })
  })
})

describe('UiSelect direction', () => {
  const change = new Subject<'ltr' | 'rtl'>()
  let direction: 'ltr' | 'rtl'
  let fixture: ComponentFixture<TestHostComponent>
  let select: UiSelect

  function setup(initial: 'ltr' | 'rtl') {
    direction = initial
    TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [
        { provide: EVENT_MANAGER_PLUGINS, useClass: UiEventManagerPlugin, multi: true },
        {
          provide: Directionality,
          useValue: {
            get value() {
              return direction
            },
            change,
          },
        },
      ],
    })
    fixture = TestBed.createComponent(TestHostComponent)
    fixture.detectChanges()
    select = fixture.debugElement.query(By.directive(UiSelect)).componentInstance
  }

  function open() {
    fixture.debugElement
      .query(By.directive(UiSelect))
      .nativeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter' }))
    fixture.detectChanges()
  }

  afterEach(() => {
    fixture.destroy()
    document.querySelector('.cdk-overlay-container')?.replaceChildren()
    TestBed.resetTestingModule()
  })

  it('passes the trigger direction to the overlay', fakeAsync(() => {
    setup('rtl')
    open()
    flush()
    expect(select.isOpen()).toBe(true)
    expect(document.querySelector('.cdk-overlay-container [dir="rtl"]')).not.toBeNull()
    expect(document.querySelector('.cdk-overlay-container [dir="ltr"]')).toBeNull()
  }))

  it('keeps the overlay ltr when the trigger is ltr', fakeAsync(() => {
    setup('ltr')
    open()
    flush()
    expect(document.querySelector('.cdk-overlay-container [dir="ltr"]')).not.toBeNull()
  }))

  it('lays the content out with the same logical edges in both directions', fakeAsync(() => {
    setup('rtl')
    open()
    flush()
    const item = document.querySelector<HTMLElement>('.cdk-overlay-container ui-select-item')
    expect(item?.className).toContain('ps-1.5')
    expect(item?.className).toContain('pe-8')
    expect(item?.className).not.toMatch(/(^|\s)p[lr]-/)
  }))

  it('closes an open list and updates the overlay direction when the direction changes', fakeAsync(() => {
    setup('rtl')
    open()
    flush()
    expect(select.isOpen()).toBe(true)

    direction = 'ltr'
    change.next('ltr')
    flush()
    fixture.detectChanges()

    expect(select.isOpen()).toBe(false)
  }))
})
