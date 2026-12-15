import { ChangeDetectionStrategy }           from '@angular/core'
import { Component }                         from '@angular/core'
import { TemplateRef }                       from '@angular/core'
import { ViewEncapsulation }                 from '@angular/core'
import { computed }                          from '@angular/core'
import { input }                             from '@angular/core'
import { NgIcon }                            from '@ng-icons/core'
import { provideIcons }                      from '@ng-icons/core'
import { lucideCircleAlert }                 from '@ng-icons/lucide'
import type { ClassValue }                   from 'clsx'
// --------------------------------------------------------
import { ZardStringTemplateOutletDirective } from '../../core/directives/string-template-outlet.directive'
import { mergeClasses }                      from '../../utils/merge-classes'
import type { ZardAlertTypeVariants }        from './alert.variants'
import { alertActionVariants }               from './alert.variants'
import { alertDescriptionVariants }          from './alert.variants'
import { alertIconVariants }                 from './alert.variants'
import { alertTitleVariants }                from './alert.variants'
import { alertVariants }                     from './alert.variants'

@Component({
  selector: 'z-alert, [z-alert]',
  imports: [NgIcon, ZardStringTemplateOutletDirective],
  template: `
    @if (zIcon() || iconName()) {
      <span [class]="iconClasses()" data-slot="alert-icon">
        <ng-container *zStringTemplateOutlet="zIcon()">
          <ng-icon [name]="iconName()" class="cn-alert-icon-glyph" />
        </ng-container>
      </span>
    }

    <div [class]="contentClasses()">
      @if (zTitle()) {
        <div [class]="titleClasses()" data-slot="alert-title">
          <ng-container *zStringTemplateOutlet="zTitle()">{{ zTitle() }}</ng-container>
        </div>
      }

      @if (zDescription()) {
        <div data-slot="alert-description" [class]="descriptionClasses()">
          <ng-container *zStringTemplateOutlet="zDescription()">{{ zDescription() }}</ng-container>
        </div>
      }

      @if (zAction()) {
        <div data-slot="alert-action" [class]="actionClasses()">
          <ng-container *zStringTemplateOutlet="zAction()" />
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideCircleAlert })],
  host: {
    '[attr.role]': 'role()',
    '[class]': 'classes()',
    'data-slot': 'alert',
  },
  exportAs: 'zAlert',
})
export class ZardAlertComponent {
  readonly class = input<ClassValue>('');
  readonly zAction = input<TemplateRef<void>>();
  readonly zDescription = input<string | TemplateRef<void>>('');
  readonly zIcon = input<TemplateRef<void> | string>();
  readonly zRole = input<'alert' | 'status'>();
  readonly zTitle = input<string | TemplateRef<void>>('');
  readonly zType = input<ZardAlertTypeVariants>('default');

  protected readonly actionClasses = computed(() => alertActionVariants());
  protected readonly classes = computed(() => mergeClasses(alertVariants({ zType: this.zType() }), this.class()));
  /**
   * The icon spans two grid rows (shadcn gives the title and the description one each). The wrapper takes both rows
   * only when it holds both, so an alert with a single line keeps the gap of the empty second row, like shadcn.
   */
  protected readonly contentClasses = computed(() =>
    mergeClasses(
      'flex flex-1 flex-col gap-[inherit]',
      this.zTitle() && this.zDescription() && "group-has-data-[slot='alert-icon']/alert:row-span-2",
    ),
  );

  protected readonly descriptionClasses = computed(() => alertDescriptionVariants({ zType: this.zType() }));
  protected readonly iconClasses = computed(() => alertIconVariants());
  protected readonly role = computed(() => this.zRole() ?? (this.zAction() ? 'status' : 'alert'));
  protected readonly titleClasses = computed(() => alertTitleVariants());

  protected readonly iconName = computed((): string | undefined => {
    const customIcon = this.zIcon();
    if (customIcon && !(customIcon instanceof TemplateRef)) {
      return customIcon;
    }

    if (this.zType() === 'destructive') {
      return 'lucideCircleAlert';
    }

    return undefined;
  });
}
