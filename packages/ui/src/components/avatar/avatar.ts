import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { booleanAttribute }        from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import { linkedSignal }            from '@angular/core'
import type { SafeUrl }            from '@angular/platform-browser'
import { NgIcon }                  from '@ng-icons/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import type { UiAvatarSize }       from './avatar.variants'
import { avatarBadgeVariants }     from './avatar.variants'
import { avatarVariants }          from './avatar.variants'
import { fallbackVariants }        from './avatar.variants'
import { imageVariants }           from './avatar.variants'

/** Rendered `<img>` size (px) per `size`, matching `size-6`/`size-8`/`size-10` in `avatarVariants`. */
const AVATAR_IMAGE_SIZE: Record<UiAvatarSize, number> = {
  sm: 24,
  default: 32,
  lg: 40,
}

@Component({
  selector: 'ui-avatar, [ui-avatar]',
  imports: [NgIcon],
  template: `
    @if (fallback()) {
      <span [class]="fallbackClasses()" [attr.aria-hidden]="imageLoaded() ? 'true' : null">
        {{ fallback() }}
      </span>
    }

    @if (src() && !imageError()) {
      <img
        [width]="imgSize()"
        [height]="imgSize()"
        [alt]="alt()"
        [class]="imgClasses()"
        [src]="imgSrc()"
        [attr.fetchpriority]="priority() ? 'high' : 'auto'"
        loading="eager"
        decoding="async"
        (error)="onImageError()"
        (load)="onImageLoad()"
      />
    }

    @if (showBadge()) {
      <div [class]="badgeClasses()">
        @if (badgeIcon()) {
          <ng-icon [name]="badgeIcon()" size="8" />
        }
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class]': 'avatarClasses()',
    '[attr.data-slot]': '"avatar"',
    '[attr.data-size]': 'size()',
  },
  exportAs: 'uiAvatar',
})
export class UiAvatar {
  readonly class = input<ClassValue>('')
  readonly alt = input<string>('')
  readonly badgeClass = input<ClassValue>('')
  readonly badgeIcon = input<string>('')
  readonly fallback = input<string>('')
  readonly priority = input(false, { transform: booleanAttribute })
  readonly size = input<UiAvatarSize>('default')
  readonly src = input<string | SafeUrl>('')
  readonly showBadge = input(false, { transform: booleanAttribute })

  // Keyed on src so a source change resets synchronously — no stale frame between sources.
  protected readonly imageError = linkedSignal(() => {
    this.src()
    return false
  })

  protected readonly imageLoaded = linkedSignal(() => {
    this.src()
    return false
  })

  protected readonly avatarClasses = computed(() =>
    mergeClasses(avatarVariants({ size: this.size() }), this.class()),
  )

  protected readonly fallbackClasses = computed(() => fallbackVariants())

  protected readonly badgeClasses = computed(() => mergeClasses(avatarBadgeVariants, this.badgeClass()))

  protected readonly imgSize = computed(() => AVATAR_IMAGE_SIZE[this.size()])

  // Under strictTemplates `<img [src]>` only accepts a string. The cast is compile-time only: at run time Angular
  // still sanitizes the URL and unwraps a SafeUrl.
  protected readonly imgSrc = computed(() => this.src() as string)

  protected readonly imgClasses = computed(() =>
    mergeClasses(imageVariants({ size: this.size() }), this.imageLoaded() && 'opacity-100'),
  )

  protected onImageLoad(): void {
    this.imageLoaded.set(true)
    this.imageError.set(false)
  }

  protected onImageError(): void {
    this.imageError.set(true)
    this.imageLoaded.set(false)
  }
}
