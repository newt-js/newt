import { InjectionToken } from '@angular/core'
// --------------------------------------------------------
import type { UiI18n }    from './i18n.types'

export const UI_LOCALE = new InjectionToken<string>('UI_LOCALE')
export const UI_I18N = new InjectionToken<UiI18n>('UI_I18N')
