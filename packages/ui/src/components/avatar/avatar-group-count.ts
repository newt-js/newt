import { ChangeDetectionStrategy }  from '@angular/core'
import { Component }                from '@angular/core'
import { ViewEncapsulation }        from '@angular/core'
import { computed }                 from '@angular/core'
import { input }                    from '@angular/core'
import type { ClassValue }          from 'clsx'
// --------------------------------------------------------
import { mergeClasses }             from '../../utils/merge-classes'
import type { UiAvatarSize }        from './avatar.variants'
import { avatarGroupCountVariants } from './avatar.variants'

/** A "+N" chip for the members a `ui-avatar-group` does not show. Place it last, after the `ui-avatar`s. */
@Component({
  selector: 'ui-avatar-group-count, [ui-avatar-group-count]',
  template: `
    <bdi>+{{ count() }}</bdi>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class]': 'classes()',
    '[attr.data-slot]': '"avatar"',
    '[attr.data-size]': 'size()',
  },
  exportAs: 'uiAvatarGroupCount',
})
export class UiAvatarGroupCount {
  readonly class = input<ClassValue>('')
  readonly count = input<number>(0)
  readonly size = input<UiAvatarSize>('default')

  protected readonly classes = computed(() =>
    mergeClasses(avatarGroupCountVariants({ size: this.size() }), this.class()),
  )
}
