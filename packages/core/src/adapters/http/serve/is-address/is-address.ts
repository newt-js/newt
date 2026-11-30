/** Whether an app is a server's address, a dev server's, rather than a built app's folder. */
export const isAddress = (app: string) => /^https?:\/\//.test(app)
