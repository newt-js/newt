import { NgOptimizedImage }         from '@angular/common'
import { ChangeDetectionStrategy }  from '@angular/core'
import { Component }                from '@angular/core'
import type { TemplateRef }         from '@angular/core'
import { ViewEncapsulation }        from '@angular/core'
import { computed }                 from '@angular/core'
import { input }                    from '@angular/core'
import { NgIcon }                   from '@ng-icons/core'
import type { ClassValue }          from 'clsx'
// --------------------------------------------------------
import { UiStringTemplateOutlet }   from '../../core/directives/string-template-outlet'
import { mergeClasses }             from '../../utils/merge-classes'
import { emptyActionsVariants }     from './empty.variants'
import { emptyDescriptionVariants } from './empty.variants'
import { emptyHeaderVariants }      from './empty.variants'
import { emptyIconVariants }        from './empty.variants'
import { emptyImageVariants }       from './empty.variants'
import { emptyTitleVariants }       from './empty.variants'
import { emptyVariants }            from './empty.variants'

@Component({
  selector: 'ui-empty',
  imports: [NgOptimizedImage, NgIcon, UiStringTemplateOutlet],
  template: `
    <div data-slot="empty-header" [class]="headerClasses()">
      @if (image(); as image) {
        <div data-slot="empty-media" data-variant="default" [class]="imageClasses()">
          <ng-container *uiStringTemplateOutlet="image">
            <img [ngSrc]="image" width="64" height="64" alt="Empty" class="mx-auto" />
          </ng-container>
        </div>
      } @else if (icon(); as icon) {
        <div data-slot="empty-media" data-variant="icon" [class]="iconClasses()" data-testid="icon">
          <ng-icon [name]="icon" class="cn-empty-icon-glyph" />
        </div>
      }

      @if (title(); as title) {
        <div data-slot="empty-title" [class]="titleClasses()">
          <ng-container *uiStringTemplateOutlet="title">{{ title }}</ng-container>
        </div>
      }

      @if (description(); as description) {
        <div data-slot="empty-description" [class]="descriptionClasses()">
          <ng-container *uiStringTemplateOutlet="description">{{ description }}</ng-container>
        </div>
      }
    </div>

    @if (actions().length) {
      <div data-slot="empty-content" [class]="actionsClasses()">
        @for (action of actions(); track $index) {
          <ng-container *uiStringTemplateOutlet="action" />
        }
      </div>
    }

    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    // The title input is content, not the host's tooltip.
    '[attr.title]': 'null',
    'data-slot': 'empty',
    '[class]': 'classes()',
  },
  exportAs: 'uiEmpty',
})
export class UiEmpty {
  readonly actions = input<TemplateRef<void>[]>([])
  readonly icon = input<string>()
  readonly image = input<string | TemplateRef<void>>()
  readonly title = input<string | TemplateRef<void>>()
  readonly description = input<string | TemplateRef<void>>()
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(emptyVariants(), this.class()))
  protected readonly headerClasses = computed(() => emptyHeaderVariants())
  protected readonly imageClasses = computed(() => emptyImageVariants())
  protected readonly iconClasses = computed(() => emptyIconVariants())
  protected readonly titleClasses = computed(() => emptyTitleVariants())
  protected readonly descriptionClasses = computed(() => emptyDescriptionVariants())
  protected readonly actionsClasses = computed(() => emptyActionsVariants())
}
