import type { EnvironmentProviders } from '@angular/core'
import { makeEnvironmentProviders }  from '@angular/core'
// --------------------------------------------------------
import { DEFAULT_LOCALE }            from './i18n.constants'
import { UI_I18N }                   from './i18n.tokens'
import { UI_LOCALE }                 from './i18n.tokens'
import type { UiI18n }               from './i18n.types'

export function provideUiI18n(locale: UiI18n | string = DEFAULT_LOCALE): EnvironmentProviders {
  if (typeof locale === 'string') {
    return makeEnvironmentProviders([{ provide: UI_LOCALE, useValue: locale }])
  }
  return makeEnvironmentProviders([
    { provide: UI_LOCALE, useValue: locale.locale },
    { provide: UI_I18N, useValue: locale },
  ])
}
