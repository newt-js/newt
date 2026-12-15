import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { ElementRef }                from '@angular/core'
import type { TemplateRef }          from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { computed }                  from '@angular/core'
import { inject }                    from '@angular/core'
import { input }                     from '@angular/core'
import type { ClassValue }           from 'clsx'
// --------------------------------------------------------
import { UiStringTemplateOutlet }    from '../../core/directives/string-template-outlet'
import { mergeClasses }              from '../../utils/merge-classes'
import type { UiFieldLegendVariant } from './field.variants'
import type { UiFieldOrientation }   from './field.variants'
import { fieldContentVariants }      from './field.variants'
import { fieldDescriptionVariants }  from './field.variants'
import { fieldErrorVariants }        from './field.variants'
import { fieldGroupVariants }        from './field.variants'
import { fieldLabelVariants }        from './field.variants'
import { fieldLegendVariants }       from './field.variants'
import { fieldSeparatorVariants }    from './field.variants'
import { fieldSetVariants }          from './field.variants'
import { fieldTitleVariants }        from './field.variants'
import { fieldVariants }             from './field.variants'

@Component({
  selector: 'ui-field-set, fieldset[ui-field-set]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'field-set',
    '[class]': 'classes()',
  },
  exportAs: 'uiFieldSet',
})
export class UiFieldSet {
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(fieldSetVariants(), this.class()))
}

@Component({
  selector: 'ui-field-legend, legend[ui-field-legend]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'field-legend',
    '[attr.data-variant]': 'variant()',
    '[class]': 'classes()',
  },
  exportAs: 'uiFieldLegend',
})
export class UiFieldLegend {
  readonly variant = input<UiFieldLegendVariant>('legend')
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(fieldLegendVariants(), this.class()))
}

@Component({
  selector: 'ui-field-group, [ui-field-group]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'field-group',
    '[class]': 'classes()',
  },
  exportAs: 'uiFieldGroup',
})
export class UiFieldGroup {
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(fieldGroupVariants(), this.class()))
}

@Component({
  selector: 'ui-field, [ui-field]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'group',
    'data-slot': 'field',
    '[attr.data-orientation]': 'orientation()',
    '[class]': 'classes()',
  },
  exportAs: 'uiField',
})
export class UiField {
  readonly orientation = input<UiFieldOrientation>('vertical')
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() =>
    mergeClasses(fieldVariants({ orientation: this.orientation() }), this.class()),
  )
}

@Component({
  selector: 'ui-field-content, [ui-field-content]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'field-content',
    '[class]': 'classes()',
  },
  exportAs: 'uiFieldContent',
})
export class UiFieldContent {
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(fieldContentVariants(), this.class()))
}

@Component({
  selector: 'ui-field-label, label[ui-field-label]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'field-label',
    '[attr.for]': 'for() || null',
    '[class]': 'classes()',
    '(click)': 'onLabelClick()',
  },
  exportAs: 'uiFieldLabel',
})
export class UiFieldLabel {
  private readonly elementRef = inject(ElementRef)

  readonly class = input<ClassValue>('')
  readonly for = input('')
  protected readonly classes = computed(() => mergeClasses(fieldLabelVariants(), this.class()))

  protected onLabelClick(): void {
    if (!this.for()) {
      return
    }

    const target = this.elementRef.nativeElement.getRootNode()?.querySelector(`#${CSS.escape(this.for())}`)
    if (target && target !== this.elementRef.nativeElement) {
      target.focus()
    }
  }
}

@Component({
  selector: 'ui-field-title, [ui-field-title]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'field-label',
    '[class]': 'classes()',
  },
  exportAs: 'uiFieldTitle',
})
export class UiFieldTitle {
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(fieldTitleVariants(), this.class()))
}

@Component({
  selector: 'ui-field-description, p[ui-field-description]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'field-description',
    '[class]': 'classes()',
  },
  exportAs: 'uiFieldDescription',
})
export class UiFieldDescription {
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(fieldDescriptionVariants(), this.class()))
}

@Component({
  selector: 'ui-field-separator',
  imports: [UiStringTemplateOutlet],
  template: `
    <div class="cn-field-separator-line"></div>
    @if (content(); as content) {
      <span class="cn-field-separator-content" data-slot="field-separator-content">
        <ng-container *uiStringTemplateOutlet="content">{{ content }}</ng-container>
      </span>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'field-separator',
    '[attr.data-content]': '!!content()',
    '[class]': 'classes()',
  },
  exportAs: 'uiFieldSeparator',
})
export class UiFieldSeparator {
  readonly content = input<string | TemplateRef<void>>('')
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(fieldSeparatorVariants(), this.class()))
}

export interface UiFieldErrorEntry {
  message?: string
}

@Component({
  selector: 'ui-field-error',
  template: `
    @let errs = uniqueErrors();
    @if (errs.length === 1) {
      {{ errs[0].message }}
    } @else if (errs.length > 1) {
      <ul class="ms-4 flex list-disc flex-col gap-1">
        @for (error of errs; track $index) {
          @if (error.message) {
            <li>{{ error.message }}</li>
          }
        }
      </ul>
    } @else {
      <ng-content />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'alert',
    'data-slot': 'field-error',
    '[class]': 'classes()',
  },
  exportAs: 'uiFieldError',
})
export class UiFieldError {
  readonly errors = input<ReadonlyArray<UiFieldErrorEntry | undefined>>([])
  readonly class = input<ClassValue>('')

  protected readonly uniqueErrors = computed(() => {
    const errs = this.errors()
    if (!errs?.length) {
      return [] as UiFieldErrorEntry[]
    }

    const map = new Map<string | undefined, UiFieldErrorEntry>()
    for (const e of errs) {
      if (!e) {
        continue
      }
      map.set(e.message, e)
    }
    return [...map.values()]
  })

  protected readonly classes = computed(() => mergeClasses(fieldErrorVariants(), this.class()))
}
