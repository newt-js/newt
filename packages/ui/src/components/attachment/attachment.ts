import { ChangeDetectionStrategy }       from '@angular/core'
import { Component }                     from '@angular/core'
import { Directive }                     from '@angular/core'
import { ElementRef }                    from '@angular/core'
import { Renderer2 }                     from '@angular/core'
import { ViewEncapsulation }             from '@angular/core'
import { booleanAttribute }              from '@angular/core'
import { computed }                      from '@angular/core'
import { inject }                        from '@angular/core'
import { input }                         from '@angular/core'
import { NgIcon }                        from '@ng-icons/core'
import { provideIcons }                  from '@ng-icons/core'
import { lucideLoaderCircle }            from '@ng-icons/lucide'
import type { ClassValue }               from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                  from '../../utils/merge-classes'
import { UiButton }                      from '../button/button'
import type { UiButtonSize }             from '../button/button.variants'
import type { UiButtonVariant }          from '../button/button.variants'
import { buttonVariants }                from '../button/button.variants'
import type { UiAttachmentMediaVariant } from './attachment.variants'
import type { UiAttachmentOrientation }  from './attachment.variants'
import type { UiAttachmentSize }         from './attachment.variants'
import type { UiAttachmentState }        from './attachment.variants'
import { attachmentActionVariants }      from './attachment.variants'
import { attachmentActionsVariants }     from './attachment.variants'
import { attachmentContentVariants }     from './attachment.variants'
import { attachmentDescriptionVariants } from './attachment.variants'
import { attachmentGroupVariants }       from './attachment.variants'
import { attachmentMediaVariants }       from './attachment.variants'
import { attachmentTitleVariants }       from './attachment.variants'
import { attachmentTriggerVariants }     from './attachment.variants'
import { attachmentVariants }            from './attachment.variants'

@Component({
  selector: 'ui-attachment, [ui-attachment]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'attachment',
    '[class]': 'classes()',
    '[attr.data-state]': 'state()',
    '[attr.data-size]': 'size()',
    '[attr.data-orientation]': 'orientation()',
    '[attr.aria-busy]': 'busy() ? "true" : null',
  },
  exportAs: 'uiAttachment',
})
export class UiAttachment {
  readonly class = input<ClassValue>('')
  readonly state = input<UiAttachmentState>('done')
  readonly size = input<UiAttachmentSize>('default')
  readonly orientation = input<UiAttachmentOrientation>('horizontal')

  readonly busy = computed(() => this.state() === 'uploading' || this.state() === 'processing')
  protected readonly classes = computed(() =>
    mergeClasses(
      attachmentVariants({ state: this.state(), size: this.size(), orientation: this.orientation() }),
      this.class(),
    ),
  )
}

@Component({
  selector: 'ui-attachment-media, [ui-attachment-media]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { 'data-slot': 'attachment-media', '[class]': 'classes()', '[attr.data-variant]': 'variant()' },
  exportAs: 'uiAttachmentMedia',
})
export class UiAttachmentMedia {
  readonly class = input<ClassValue>('')
  readonly variant = input<UiAttachmentMediaVariant>('icon')
  protected readonly classes = computed(() =>
    mergeClasses(attachmentMediaVariants({ variant: this.variant() }), this.class()),
  )
}

@Component({
  selector: 'ui-attachment-content, [ui-attachment-content]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { 'data-slot': 'attachment-content', '[class]': 'classes()' },
  exportAs: 'uiAttachmentContent',
})
export class UiAttachmentContent {
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(attachmentContentVariants(), this.class()))
}

@Component({
  selector: 'ui-attachment-title, [ui-attachment-title]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { 'data-slot': 'attachment-title', '[class]': 'classes()' },
  exportAs: 'uiAttachmentTitle',
})
export class UiAttachmentTitle {
  private readonly attachment = inject(UiAttachment, { optional: true })
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() =>
    mergeClasses(attachmentTitleVariants(), this.attachment?.busy() && 'shimmer', this.class()),
  )
}

@Component({
  selector: 'ui-attachment-description, [ui-attachment-description]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { 'data-slot': 'attachment-description', '[class]': 'classes()' },
  exportAs: 'uiAttachmentDescription',
})
export class UiAttachmentDescription {
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(attachmentDescriptionVariants(), this.class()))
}

@Component({
  selector: 'ui-attachment-actions, [ui-attachment-actions]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { 'data-slot': 'attachment-actions', '[class]': 'classes()' },
  exportAs: 'uiAttachmentActions',
})
export class UiAttachmentActions {
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(attachmentActionsVariants(), this.class()))
}

@Component({
  selector: 'button[ui-attachment-action], a[ui-attachment-action]',
  imports: [NgIcon],
  template: `
    @if (loading()) {
      <ng-icon name="lucideLoaderCircle" class="animate-spin duration-2000" />
    }
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideLoaderCircle })],
  host: {
    'data-slot': 'attachment-action',
    '[class]': 'classes()',
    '[attr.role]': 'null',
    '[attr.tabindex]': 'isLink && disabled() ? -1 : tabindex()',
    '[attr.disabled]': '!isLink && disabled() ? "" : null',
    '[attr.aria-disabled]': 'disabled() ? "true" : null',
    '[attr.data-disabled]': 'disabled() || null',
    '[attr.type]': 'isLink ? null : type()',
  },
  exportAs: 'uiAttachmentAction',
})
export class UiAttachmentAction extends UiButton {
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement
  private readonly renderer = inject(Renderer2)
  protected readonly isLink = this.host.tagName === 'A'
  override readonly variant = input<UiButtonVariant>('ghost')
  override readonly size = input<UiButtonSize>('icon-xs')
  readonly type = input<'button' | 'submit' | 'reset'>('button')
  readonly tabindex = input<string | number | null>(null)

  protected override readonly classes = computed(() =>
    mergeClasses(
      buttonVariants({
        variant: this.variant(),
        size: this.size(),
        shape: this.shape(),
        loading: this.loading(),
        disabled: this.disabled(),
      }),
      attachmentActionVariants(),
      this.class(),
    ),
  )

  // Capture precedes Angular's coalesced consumer listeners.
  private readonly removeClickListener = this.renderer.listen(
    this.host,
    'click',
    (event: MouseEvent) => this.onClick(event),
    { capture: true },
  )

  private readonly removeKeyListener = this.renderer.listen(
    this.host,
    'keydown',
    (event: KeyboardEvent) => this.onKeyDown(event),
    { capture: true },
  )

  override ngOnDestroy(): void {
    this.removeClickListener()
    this.removeKeyListener()
    super.ngOnDestroy()
  }

  onClick(event: MouseEvent): void {
    if (this.disabled()) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    if (this.disabled() && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }
}

@Directive({
  selector: 'button[ui-attachment-trigger], a[ui-attachment-trigger]',
  host: {
    'data-slot': 'attachment-trigger',
    '[class]': 'classes()',
    '[attr.type]': 'isLink ? null : type()',
  },
  exportAs: 'uiAttachmentTrigger',
})
export class UiAttachmentTrigger {
  protected readonly isLink = inject(ElementRef<HTMLElement>).nativeElement.tagName === 'A'
  readonly class = input<ClassValue>('')
  readonly type = input<'button' | 'submit' | 'reset'>('button')
  protected readonly classes = computed(() => mergeClasses(attachmentTriggerVariants(), this.class()))
}

@Component({
  selector: 'ui-attachment-group, [ui-attachment-group]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'attachment-group',
    role: 'group',
    tabindex: '0',
    '[class]': 'classes()',
    '(keydown)': 'onKeyDown($event)',
  },
  exportAs: 'uiAttachmentGroup',
})
export class UiAttachmentGroup {
  private readonly elementRef = inject(ElementRef<HTMLElement>)
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() => mergeClasses(attachmentGroupVariants(), this.class()))

  onKeyDown(event: KeyboardEvent): void {
    const host = this.elementRef.nativeElement
    if (
      event.target !== host ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return
    }
    if (!host.children.length || host.clientWidth <= 0 || host.scrollWidth <= host.clientWidth) {
      return
    }
    event.preventDefault()
    // Arrow keys follow the visual direction (like native scrolling), and scrollBy's `left` is physical:
    // ArrowRight always moves the viewport to the right edge, which is the start of an RTL group.
    host.scrollBy({ left: event.key === 'ArrowRight' ? host.clientWidth : -host.clientWidth, behavior: 'auto' })
  }
}
