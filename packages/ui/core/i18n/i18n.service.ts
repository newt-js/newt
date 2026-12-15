import { Injectable }      from '@angular/core'
import { LOCALE_ID }       from '@angular/core'
import type { Signal }     from '@angular/core'
import { computed }        from '@angular/core'
import { inject }          from '@angular/core'
import { signal }          from '@angular/core'
// --------------------------------------------------------
import { DEFAULT_LOCALE }  from './i18n.constants'
import { UI_I18N }         from './i18n.tokens'
import { UI_LOCALE }       from './i18n.tokens'
import type { UiI18n }     from './i18n.types'
import { getPresetLocale } from './locales/registry'

function isPlainObject(item: unknown): item is Record<string, unknown> {
  return typeof item === 'object' && item !== null && !Array.isArray(item)
}

function deepMerge<T extends Record<string, unknown>>(target: T, source: Partial<T>): T {
  const result: Record<string, unknown> = { ...target }
  for (const [key, sourceVal] of Object.entries(source)) {
    const targetVal = target[key]
    if (isPlainObject(sourceVal) && isPlainObject(targetVal)) {
      result[key] = deepMerge(targetVal, sourceVal)
    } else if (sourceVal !== undefined) {
      result[key] = sourceVal
    }
  }
  return result as T
}

@Injectable({
  providedIn: 'root',
})
export class UiI18nService {
  private readonly injectedI18n = inject(UI_I18N, { optional: true })
  private readonly injectedLocale = inject(UI_LOCALE, { optional: true })
  private readonly ngLocaleId = inject(LOCALE_ID, { optional: true })

  private readonly state = signal<UiI18n>(this.initInitialState())

  readonly locale: Signal<string> = computed(() => this.state().locale)

  readonly current: Signal<UiI18n> = this.state.asReadonly()

  setLocale(locale: UiI18n | string): void {
    if (typeof locale !== 'string') {
      this.state.set(locale)
      return
    }

    const preset = getPresetLocale(locale)
    this.state.set({ ...(preset ?? {}), locale })
  }

  setTranslation(translation: Partial<UiI18n>): void {
    this.state.update(
      current =>
        deepMerge(current as Record<string, unknown>, translation as Record<string, unknown>) as UiI18n,
    )
  }

  getLocale(): string {
    return this.locale()
  }

  getCurrent(): UiI18n {
    return this.state()
  }

  getLocaleData<T>(key: string, defaultValue?: T): Signal<T> {
    return computed(() => {
      const data = (this.state() as Record<string, unknown>)[key]
      return (data !== undefined ? data : defaultValue) as T
    })
  }

  private initInitialState(): UiI18n {
    if (this.injectedI18n) {
      return this.injectedI18n
    }
    const resolvedLocale =
      this.injectedLocale ??
      (typeof this.ngLocaleId === 'string' && this.ngLocaleId ? this.ngLocaleId : DEFAULT_LOCALE)

    const preset = getPresetLocale(resolvedLocale)
    return { ...(preset ?? {}), locale: resolvedLocale }
  }
}
