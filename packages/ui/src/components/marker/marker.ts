import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { TemplateRef }             from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { contentChild }            from '@angular/core'
import { input }                   from '@angular/core'
import { NgIcon }                  from '@ng-icons/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { UiStringTemplateOutlet }  from '../../core/directives/string-template-outlet'
import { mergeClasses }            from '../../utils/merge-classes'
import type { UiMarkerVariant }    from './marker.variants'
import { markerContentVariants }   from './marker.variants'
import { markerIconVariants }      from './marker.variants'
import { markerVariants }          from './marker.variants'

@Component({
  selector: 'ui-marker-icon, [ui-marker-icon]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'marker-icon',
    'aria-hidden': 'true',
    '[class]': 'classes()',
  },
  exportAs: 'uiMarkerIcon',
})
export class UiMarkerIcon {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(markerIconVariants(), this.class()))
}

@Component({
  selector: 'ui-marker-content, [ui-marker-content]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'marker-content',
    '[class]': 'classes()',
  },
  exportAs: 'uiMarkerContent',
})
export class UiMarkerContent {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(markerContentVariants(), this.class()))
}

@Component({
  selector: 'ui-marker, [ui-marker]',
  imports: [NgIcon, UiMarkerContent, UiMarkerIcon, UiStringTemplateOutlet],
  template: `
    <ng-content select="ui-marker-icon, [ui-marker-icon]" />
    @if (icon() && !hasIcon()) {
      <ui-marker-icon>
        <ng-container *uiStringTemplateOutlet="icon()">
          <ng-icon [name]="iconName()!" class="size-4!" />
        </ng-container>
      </ui-marker-icon>
    }

    <ng-content select="ui-marker-content, [ui-marker-content]" />
    @if (!hasContent()) {
      <ui-marker-content>
        <ng-content />
      </ui-marker-content>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'marker',
    '[attr.data-variant]': 'variant()',
    '[class]': 'classes()',
  },
  exportAs: 'uiMarker',
})
export class UiMarker {
  readonly variant = input<UiMarkerVariant>('default')
  readonly icon = input<TemplateRef<void> | string>()
  readonly class = input<ClassValue>('')

  // Without projected slots the marker builds the row from its inputs. A projected slot wins, for a `class` such as
  // `shimmer` or an icon that is a component like `ui-spinner`.
  private readonly projectedIcon = contentChild(UiMarkerIcon, { descendants: false })
  private readonly projectedContent = contentChild(UiMarkerContent, { descendants: false })

  protected readonly hasIcon = computed(() => !!this.projectedIcon())
  protected readonly hasContent = computed(() => !!this.projectedContent())
  protected readonly classes = computed(() =>
    mergeClasses(markerVariants({ variant: this.variant() }), this.class()),
  )

  protected readonly iconName = computed((): string | undefined => {
    const icon = this.icon()
    return icon instanceof TemplateRef ? undefined : icon
  })
}
