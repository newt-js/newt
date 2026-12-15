import { ChangeDetectionStrategy }     from '@angular/core'
import { Component }                   from '@angular/core'
import { Directive }                   from '@angular/core'
import { ViewEncapsulation }           from '@angular/core'
import { computed }                    from '@angular/core'
import { input }                       from '@angular/core'
import type { ClassValue }             from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                from '../../utils/merge-classes'
import { separatorVariants }           from '../separator/separator.variants'
import { sidebarContentVariants }      from './sidebar.variants'
import { sidebarFooterVariants }       from './sidebar.variants'
import { sidebarGroupActionVariants }  from './sidebar.variants'
import { sidebarGroupContentVariants } from './sidebar.variants'
import { sidebarGroupLabelVariants }   from './sidebar.variants'
import { sidebarGroupVariants }        from './sidebar.variants'
import { sidebarHeaderVariants }       from './sidebar.variants'
import { sidebarSeparatorVariants }    from './sidebar.variants'

@Component({
  selector: 'ui-sidebar-header, [ui-sidebar-header]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-header',
    'data-sidebar': 'header',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarHeader',
})
export class UiSidebarHeader {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarHeaderVariants(), this.class()))
}

@Component({
  selector: 'ui-sidebar-footer, [ui-sidebar-footer]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-footer',
    'data-sidebar': 'footer',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarFooter',
})
export class UiSidebarFooter {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarFooterVariants(), this.class()))
}

@Component({
  selector: 'ui-sidebar-content, [ui-sidebar-content]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-content',
    'data-sidebar': 'content',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarContent',
})
export class UiSidebarContent {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarContentVariants(), this.class()))
}

@Component({
  selector: 'ui-sidebar-separator',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-separator',
    'data-sidebar': 'separator',
    'data-orientation': 'horizontal',
    role: 'none',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarSeparator',
})
export class UiSidebarSeparator {
  readonly class = input<ClassValue>('')

  // `block`: the host is a custom element, inline by default.
  protected readonly classes = computed(() =>
    mergeClasses(separatorVariants(), 'block', sidebarSeparatorVariants(), this.class()),
  )
}

/**
 * The sidebar look for `<input ui-input ui-sidebar-input />`. Static host classes, so `ui-input`'s own `[class]`
 * binding cannot drop them; `!important`, because no `cn()` merges utilities across two directives.
 */

@Directive({
  selector: 'input[ui-sidebar-input]',
  host: {
    'data-slot': 'sidebar-input',
    'data-sidebar': 'input',
    class: 'h-8! w-full bg-background! shadow-none dark:bg-input/30!',
  },
  exportAs: 'uiSidebarInput',
})
export class UiSidebarInput {}

@Component({
  selector: 'ui-sidebar-group, [ui-sidebar-group]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-group',
    'data-sidebar': 'group',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarGroup',
})
export class UiSidebarGroup {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarGroupVariants(), this.class()))
}

@Component({
  selector: 'ui-sidebar-group-label, [ui-sidebar-group-label]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-group-label',
    'data-sidebar': 'group-label',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarGroupLabel',
})
export class UiSidebarGroupLabel {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarGroupLabelVariants(), this.class()))
}

@Component({
  selector: 'button[ui-sidebar-group-action]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-group-action',
    'data-sidebar': 'group-action',
    type: 'button',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarGroupAction',
})
export class UiSidebarGroupAction {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarGroupActionVariants(), this.class()))
}

@Component({
  selector: 'ui-sidebar-group-content, [ui-sidebar-group-content]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-group-content',
    'data-sidebar': 'group-content',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarGroupContent',
})
export class UiSidebarGroupContent {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarGroupContentVariants(), this.class()))
}
