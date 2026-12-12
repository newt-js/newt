import { Worker }                  from '@newt-js/core'
// --------------------------------------------------------
import type { UserSignUp_Created } from '../../user-sign-up'
import type { User_Deps }          from '../user.deps'
import type { User_Module }        from '../user.module'

export class User_SignUp_On_UserSignUp_Created extends Worker<User_Module, User_Deps> {

  event(deps: User_Deps) {
    return deps.userSignUp.events.created
  }

  run(users: User_Module, { id }: UserSignUp_Created['data']) {
    return users.signUp(id.value)
  }

}
