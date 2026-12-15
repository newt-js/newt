import { UiAvatar }           from './avatar'
import { UiAvatarGroup }      from './avatar-group'
import { UiAvatarGroupCount } from './avatar-group-count'

/** Every part of the avatar component, for a template that uses more than one. */
export const UiAvatarImports = [
  UiAvatar,
  UiAvatarGroup,
  UiAvatarGroupCount,
] as const
