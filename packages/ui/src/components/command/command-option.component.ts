import type { ZardCommandOptionGroupComponent } from '@/components/command/command-option-group.component'
import { ZardCommand }                          from '@/components/command/command.tokens'
import type { ZardCommandItemVariants }         from '@/components/command/command.variants'
import { commandItemVariants }                  from '@/components/command/command.variants'
import { commandShortcutVariants }              from '@/components/command/command.variants'
import { mergeClasses }                         from '@/utils/merge-classes'
import { ChangeDetectionStrategy }              from '@angular/core'
import { Component }                            from '@angular/core'
import { ElementRef }                           from '@angular/core'
import { ViewEncapsulation }                    from '@angular/core'
import { booleanAttribute }                     from '@angular/core'
import { computed }                             from '@angular/core'
import { effect }                               from '@angular/core'
import { inject }                               from '@angular/core'
import { input }                                from '@angular/core'
import { signal }                               from '@angular/core'
import type { IconName }                        from '@ng-icons/core'
import { NgIcon }                               from '@ng-icons/core'
import type { ClassValue }                      from 'clsx'

@Component({
  selector: 'z-command-option',
  imports: [NgIcon],
  template: `
    @if (isOptionVisible()) {
      <div
        [class]="classes()"
        data-slot="command-item"
        [attr.role]="'option'"
        [attr.aria-selected]="isSelected()"
        [attr.data-selected]="isSelected() ? '' : null"
        [attr.data-disabled]="zDisabled()"
        [attr.tabindex]="0"
        (click)="onClick()"
        (keydown.{enter,space}.prevent)="onClick()"
        (mouseenter)="onMouseEnter()"
      >
        <ng-content select="[data-slot=command-option-leading]" />
        @if (zIcon()) {
          <ng-icon [name]="zIcon()!" />
        }
        <span class="flex-1">{{ zLabel() }}</span>
        @if (zShortcut()) {
          <span [class]="shortcutClasses()" data-slot="command-shortcut">{{ zShortcut() }}</span>
        }
        <ng-content select="[data-slot=command-option-trailing]" />
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  exportAs: 'zCommandOption',
})
export class ZardCommandOptionComponent {
  private readonly elementRef = inject(ElementRef);
  private readonly parentCommandComponent = inject(ZardCommand, { optional: true });

  readonly zValue = input.required<unknown>();
  readonly zLabel = input.required<string>();
  readonly zCommand = input<string>('');
  readonly zIcon = input<IconName>();
  readonly zShortcut = input<string>('');
  readonly zDisabled = input(false, { transform: booleanAttribute });
  readonly variant = input<ZardCommandItemVariants>('default');
  readonly class = input<ClassValue>('');
  readonly parentCommand = input<ZardCommand | null>(null);
  readonly commandGroup = input<ZardCommandOptionGroupComponent | null>(null);

  readonly isSelected = signal(false);

  protected readonly classes = computed(() =>
    mergeClasses(commandItemVariants({ variant: this.variant() }), this.class()),
  );

  protected readonly shortcutClasses = computed(() => mergeClasses(commandShortcutVariants()));

  private get commandComponent() {
    let parent = this.parentCommand();
    parent ||= this.parentCommandComponent;
    return parent;
  }

  protected readonly isOptionVisible = computed(() => {
    const parent = this.commandComponent;

    if (!parent) {
      return true;
    }
    /*
      If no search term, show this option, otherwise check
      if this option is included in the filtered list
     */
    return !parent.searchTerm() || parent.filteredOptions().includes(this);
  });

  constructor() {
    effect(onCleanup => {
      const cmd = this.parentCommand();
      const grp = this.commandGroup();

      if (cmd) {
        cmd.registerOption(this);
        onCleanup(() => cmd.unregisterOption(this));
      }

      if (grp) {
        grp.registerOption(this);
        onCleanup(() => grp.unregisterOption(this));
      }
    });
  }

  onClick() {
    if (this.zDisabled()) {
      return;
    }

    this.commandComponent?.selectOption(this);
  }

  onMouseEnter() {
    if (this.zDisabled()) {
      return;
    }
    const parent = this.commandComponent;
    if (!parent) {
      return;
    }
    const idx = parent.filteredOptions().indexOf(this);
    if (idx >= 0) {
      parent.setActiveByIndex(idx);
    }
  }

  setSelected(selected: boolean) {
    this.isSelected.set(selected);
  }

  /**
   * Brings this option into view. Focus intentionally stays on the search
   * input while navigating, so typing keeps filtering the list.
   */
  scrollIntoView() {
    this.elementRef.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}
