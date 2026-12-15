import { ChangeDetectionStrategy }  from '@angular/core'
import { Component }                from '@angular/core'
import { TemplateRef }              from '@angular/core'
import { ViewEncapsulation }        from '@angular/core'
import { computed }                 from '@angular/core'
import { input }                    from '@angular/core'
import { NgIcon }                   from '@ng-icons/core'
import { provideIcons }             from '@ng-icons/core'
import { lucideCircleAlert }        from '@ng-icons/lucide'
import type { ClassValue }          from 'clsx'
// --------------------------------------------------------
import { UiStringTemplateOutlet }   from '../../core/directives/string-template-outlet'
import { mergeClasses }             from '../../utils/merge-classes'
import type { UiAlertVariant }      from './alert.variants'
import { alertActionVariants }      from './alert.variants'
import { alertDescriptionVariants } from './alert.variants'
import { alertIconVariants }        from './alert.variants'
import { alertTitleVariants }       from './alert.variants'
import { alertVariants }            from './alert.variants'

@Component({
  selector: 'ui-alert, [ui-alert]',
  imports: [NgIcon, UiStringTemplateOutlet],
  template: `
    @if (icon() || iconName()) {
      <span [class]="iconClasses()" data-slot="alert-icon">
        <ng-container *uiStringTemplateOutlet="icon()">
          <ng-icon [name]="iconName()" class="cn-alert-icon-glyph" />
        </ng-container>
      </span>
    }

    <div [class]="contentClasses()">
      @if (title()) {
        <div [class]="titleClasses()" data-slot="alert-title">
          <ng-container *uiStringTemplateOutlet="title()">{{ title() }}</ng-container>
        </div>
      }

      @if (description()) {
        <div data-slot="alert-description" [class]="descriptionClasses()">
          <ng-container *uiStringTemplateOutlet="description()">{{ description() }}</ng-container>
        </div>
      }

      @if (action()) {
        <div data-slot="alert-action" [class]="actionClasses()">
          <ng-container *uiStringTemplateOutlet="action()" />
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideCircleAlert })],
  host: {
    // The title input is content, not the host's tooltip.
    '[attr.title]': 'null',
    '[attr.role]': 'resolvedRole()',
    '[class]': 'classes()',
    'data-slot': 'alert',
  },
  exportAs: 'uiAlert',
})
export class UiAlert {
  readonly class = input<ClassValue>('')
  readonly action = input<TemplateRef<void>>()
  readonly description = input<string | TemplateRef<void>>('')
  readonly icon = input<TemplateRef<void> | string>()
  readonly role = input<'alert' | 'status'>()
  readonly title = input<string | TemplateRef<void>>('')
  readonly variant = input<UiAlertVariant>('default')

  protected readonly actionClasses = computed(() => alertActionVariants())
  protected readonly classes = computed(() => mergeClasses(alertVariants({ variant: this.variant() }), this.class()))
  // The icon spans two grid rows, one for the title and one for the description. The wrapper takes both only when
  // it holds both, so a one-line alert keeps the gap of the empty second row.
  protected readonly contentClasses = computed(() =>
    mergeClasses(
      'flex flex-1 flex-col gap-[inherit]',
      this.title() && this.description() && "group-has-data-[slot='alert-icon']/alert:row-span-2",
    ),
  )

  protected readonly descriptionClasses = computed(() => alertDescriptionVariants({ variant: this.variant() }))
  protected readonly iconClasses = computed(() => alertIconVariants())
  protected readonly resolvedRole = computed(() => this.role() ?? (this.action() ? 'status' : 'alert'))
  protected readonly titleClasses = computed(() => alertTitleVariants())

  protected readonly iconName = computed((): string | undefined => {
    const customIcon = this.icon()
    if (customIcon && !(customIcon instanceof TemplateRef)) {
      return customIcon
    }

    if (this.variant() === 'destructive') {
      return 'lucideCircleAlert'
    }

    return undefined
  })
}
