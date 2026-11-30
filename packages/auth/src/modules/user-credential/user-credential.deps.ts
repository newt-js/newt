import type { Application_Module }       from '../application'
import type { ApplicationClient_Module } from '../application-client'
import type { User_Module }              from '../user'
import type { UserEmailLink_Module }     from '../user-email-link'

export type UserCredential_Deps = {
  application: Application_Module
  applicationClient: ApplicationClient_Module
  user: User_Module
  userEmailLink: UserEmailLink_Module
}
