import { bootstrapApplication } from '@angular/platform-browser'
// --------------------------------------------------------
import { App }                  from './app'
import { appConfig }            from './app'

bootstrapApplication(App, appConfig).catch((error: unknown) => console.error(error))
