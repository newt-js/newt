/** An email with a link to set a password. Never what someone typed to sign up: an email goes to whoever they wrote. */
export type LinkEmail = { subject: string, text: (link: string) => string }

const NOT_YOU = 'If it was not you, ignore this email.'

export function accessEmail(application: string): LinkEmail {
  return {
    subject: `You have access to ${application}`,
    text: link => `Set your password to sign in to ${application}: ${link}`,
  }
}

export function signUpEmail(application: string): LinkEmail {
  return {
    subject: `Finish creating your account in ${application}`,
    text: link => `Set your password to finish creating your account in ${application}: ${link}\n\n${NOT_YOU}`,
  }
}

export function resetEmail(application: string): LinkEmail {
  return {
    subject: `Choose a new password for ${application}`,
    text: link => `Choose a new password to sign in to ${application}: ${link}\n\nThe link works for one hour. ${NOT_YOU}`,
  }
}

export function accountExistsEmail(application: string, signIn: string): { subject: string, text: string } {
  return {
    subject: `You already have an account in ${application}`,
    text: `You asked to create an account in ${application}, and you already have one. Sign in: ${signIn}\n\n${NOT_YOU}`,
  }
}
