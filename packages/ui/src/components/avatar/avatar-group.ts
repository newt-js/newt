import { ChangeDetectionStrategy }       from '@angular/core'
import { Component }                     from '@angular/core'
import { ViewEncapsulation }             from '@angular/core'
import { computed }                      from '@angular/core'
import { input }                         from '@angular/core'
import type { ClassValue }               from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                  from '../../utils/merge-classes'
import type { UiAvatarGroupOrientation } from './avatar.variants'
import { avatarGroupVariants }           from './avatar.variants'

@Component({
  selector: 'ui-avatar-group',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class]': 'classes()',
  },
  exportAs: 'uiAvatarGroup',
})
export class UiAvatarGroup {
  readonly orientation = input<UiAvatarGroupOrientation>('horizontal')
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() =>
    mergeClasses(avatarGroupVariants({ orientation: this.orientation() }), this.class()),
  )
}
