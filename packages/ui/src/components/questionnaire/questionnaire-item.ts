import { ChangeDetectionStrategy }        from '@angular/core'
import { Component }                      from '@angular/core'
import { ViewEncapsulation }              from '@angular/core'
import { booleanAttribute }               from '@angular/core'
import { computed }                       from '@angular/core'
import { contentChildren }                from '@angular/core'
import { forwardRef }                     from '@angular/core'
import { inject }                         from '@angular/core'
import { input }                          from '@angular/core'
import { signal }                         from '@angular/core'
import type { ClassValue }                from 'clsx'
// --------------------------------------------------------
import { UiId }                           from '../../core/directives/id'
import { mergeClasses }                   from '../../utils/merge-classes'
import { UiQuestionnaire }                from './questionnaire'
import { UI_QUESTIONNAIRE_CHOICE }        from './questionnaire.tokens'
import { UI_QUESTIONNAIRE_ITEM }          from './questionnaire.tokens'
import type { UiQuestionnaireChoiceRef }  from './questionnaire.tokens'
import type { UiQuestionnaireItemRef }    from './questionnaire.tokens'
import type { UiQuestionnaireItemConfig } from './questionnaire.types'
import { questionnaireItemVariants }      from './questionnaire.variants'

const optionalBooleanAttribute = (value: unknown): boolean | undefined =>
  value === undefined || value === null ? undefined : booleanAttribute(value)

@Component({
  selector: 'ui-questionnaire-item',
  template: `
    <fieldset
      [disabled]="isDisabled()"
      [attr.aria-invalid]="isInvalid() ? 'true' : null"
      [attr.aria-describedby]="ariaDescribedBy()"
      [attr.data-active]="isActive() ? '' : null"
      [class]="classes()"
    >
      <ng-content />
    </fieldset>
  `,
  providers: [{ provide: UI_QUESTIONNAIRE_ITEM, useExisting: forwardRef(() => UiQuestionnaireItem) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'contents',
    'data-slot': 'questionnaire-item',
    '[attr.data-questionnaire-name]': 'name()',
    '[attr.aria-invalid]': 'isInvalid() ? "true" : null',
    '[attr.data-disabled]': 'isDisabled() ? "" : null',
    '[hidden]': '!isActive()',
  },
  hostDirectives: [UiId],
  exportAs: 'uiQuestionnaireItem',
})
export class UiQuestionnaireItem implements UiQuestionnaireItemRef {
  private readonly questionnaire = inject(UiQuestionnaire)
  private readonly uniqueId = inject(UiId)

  readonly name = input.required<string>()
  // `undefined` means "not set": the matching `[items]` entry decides, then the default (false).
  readonly required = input<boolean | undefined, unknown>(undefined, { transform: optionalBooleanAttribute })
  readonly multiple = input<boolean | undefined, unknown>(undefined, { transform: optionalBooleanAttribute })
  readonly disabled = input<boolean | undefined, unknown>(undefined, { transform: optionalBooleanAttribute })
  readonly invalid = input(false, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  readonly descriptionPresent = signal(false)
  readonly errorPresent = signal(false)
  readonly descriptionId = computed(() => `${this.uniqueId.id()}-description`)
  readonly errorId = computed(() => `${this.uniqueId.id()}-error`)
  private readonly choices = contentChildren<UiQuestionnaireChoiceRef>(UI_QUESTIONNAIRE_CHOICE, {
    descendants: true,
  })

  // View effects of the root can run before the item's own inputs are bound; the item is skipped until then.
  private readonly boundName = computed(() => {
    try {
      return this.name()
    } catch {
      return undefined
    }
  })

  private readonly definition = computed(() => this.questionnaire.items().find(item => item.name === this.boundName()))

  readonly settings = computed<UiQuestionnaireItemConfig | null>(() => {
    const name = this.boundName()
    if (name === undefined) {
      return null
    }

    const definition = this.definition()
    return {
      name,
      required: this.required() ?? definition?.required ?? false,
      multiple: this.multiple() ?? definition?.multiple ?? false,
      disabled: this.disabled() ?? definition?.disabled ?? false,
    }
  })

  readonly isRequired = computed(() => this.settings()?.required === true)
  readonly isMultiple = computed(() => this.settings()?.multiple === true)
  readonly itemDisabled = computed(() => this.settings()?.disabled === true)
  // Enabled choices in DOM order; the shortcut badges, aria-keyshortcuts and key handling all index into this.
  private readonly enabledChoices = computed(() => this.choices().filter(choice => !choice.disabledState()))
  readonly isDisabled = computed(() => this.itemDisabled() || this.questionnaire.disabled())
  // A disabled questionnaire keeps its active item visible (as a disabled fieldset); only an item that is
  // itself disabled leaves the flow.
  readonly isActive = computed(() => this.questionnaire.active() === this.name() && !this.itemDisabled())
  readonly isInvalid = computed(() => this.invalid() || this.questionnaire.isInvalid(this.name()))
  readonly ariaDescribedBy = computed(() => {
    const ids: string[] = []
    if (this.descriptionPresent()) {
      ids.push(this.descriptionId())
    }
    if (this.errorPresent() && this.isInvalid()) {
      ids.push(this.errorId())
    }
    return ids.length > 0 ? ids.join(' ') : null
  })

  /** The shortcut label of a choice, or null when shortcuts are off or this item is not the active one. */
  readonly shortcutFor = (choice: UiQuestionnaireChoiceRef): string | null => {
    const mode = this.questionnaire.shortcuts()
    if (mode === 'none' || !this.isActive()) {
      return null
    }

    const index = this.enabledChoices().indexOf(choice)
    if (index < 0) {
      return null
    }
    if (mode === 'letters') {
      return index < 26 ? String.fromCharCode(97 + index) : null
    }
    return index < 9 ? String(index + 1) : null
  }

  choiceAt(index: number): UiQuestionnaireChoiceRef | undefined {
    return this.enabledChoices()[index]
  }

  protected readonly classes = computed(() => mergeClasses(questionnaireItemVariants(), this.class()))
}
