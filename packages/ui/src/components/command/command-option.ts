import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { ElementRef }                from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { booleanAttribute }          from '@angular/core'
import { computed }                  from '@angular/core'
import { effect }                    from '@angular/core'
import { inject }                    from '@angular/core'
import { input }                     from '@angular/core'
import { signal }                    from '@angular/core'
import type { IconName }             from '@ng-icons/core'
import { NgIcon }                    from '@ng-icons/core'
import type { ClassValue }           from 'clsx'
// --------------------------------------------------------
import { mergeClasses }              from '../../utils/merge-classes'
import type { UiCommandOptionGroup } from './command-option-group'
import { UiCommandRef }              from './command.tokens'
import type { UiCommandItemVariant } from './command.variants'
import { commandItemVariants }       from './command.variants'
import { commandShortcutVariants }   from './command.variants'

@Component({
  selector: 'ui-command-option',
  imports: [NgIcon],
  template: `
    @if (isOptionVisible()) {
      <div
        [class]="classes()"
        data-slot="command-item"
        [attr.role]="'option'"
        [attr.aria-selected]="isSelected()"
        [attr.data-selected]="isSelected() ? '' : null"
        [attr.data-disabled]="disabled()"
        [attr.tabindex]="0"
        (click)="onClick()"
        (keydown.{enter,space}.prevent)="onClick()"
        (mouseenter)="onMouseEnter()"
      >
        <ng-content select="[data-slot=command-option-leading]" />
        @if (icon()) {
          <ng-icon [name]="icon()!" />
        }
        <span class="flex-1">{{ label() }}</span>
        @if (shortcut()) {
          <span [class]="shortcutClasses()" data-slot="command-shortcut">{{ shortcut() }}</span>
        }
        <ng-content select="[data-slot=command-option-trailing]" />
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  exportAs: 'uiCommandOption',
})
export class UiCommandOption {
  private readonly elementRef = inject(ElementRef)
  private readonly parentCommandComponent = inject(UiCommandRef, { optional: true })

  readonly value = input.required<unknown>()
  readonly label = input.required<string>()
  readonly command = input<string>('')
  readonly icon = input<IconName>()
  readonly shortcut = input<string>('')
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly variant = input<UiCommandItemVariant>('default')
  readonly class = input<ClassValue>('')
  readonly parentCommand = input<UiCommandRef | null>(null)
  readonly commandGroup = input<UiCommandOptionGroup | null>(null)

  readonly isSelected = signal(false)

  protected readonly classes = computed(() =>
    mergeClasses(commandItemVariants({ variant: this.variant() }), this.class()),
  )

  protected readonly shortcutClasses = computed(() => mergeClasses(commandShortcutVariants()))

  private get commandComponent() {
    let parent = this.parentCommand()
    parent ||= this.parentCommandComponent
    return parent
  }

  protected readonly isOptionVisible = computed(() => {
    const parent = this.commandComponent

    if (!parent) {
      return true
    }
    return !parent.searchTerm() || parent.filteredOptions().includes(this)
  })

  constructor() {
    effect(onCleanup => {
      const cmd = this.parentCommand()
      const grp = this.commandGroup()

      if (cmd) {
        cmd.registerOption(this)
        onCleanup(() => cmd.unregisterOption(this))
      }

      if (grp) {
        grp.registerOption(this)
        onCleanup(() => grp.unregisterOption(this))
      }
    })
  }

  onClick() {
    if (this.disabled()) {
      return
    }

    this.commandComponent?.selectOption(this)
  }

  onMouseEnter() {
    if (this.disabled()) {
      return
    }
    const parent = this.commandComponent
    if (!parent) {
      return
    }
    const idx = parent.filteredOptions().indexOf(this)
    if (idx >= 0) {
      parent.setActiveByIndex(idx)
    }
  }

  setSelected(selected: boolean) {
    this.isSelected.set(selected)
  }

  /** Brings this option into view. Focus stays on the search input, so typing keeps filtering. */

  scrollIntoView() {
    this.elementRef.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }
}
