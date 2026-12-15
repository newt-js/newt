import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ElementRef }              from '@angular/core'
import type { OnDestroy }          from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { afterNextRender }         from '@angular/core'
import { booleanAttribute }        from '@angular/core'
import { computed }                from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import { signal }                  from '@angular/core'
import { NgIcon }                  from '@ng-icons/core'
import { provideIcons }            from '@ng-icons/core'
import { lucideLoaderCircle }      from '@ng-icons/lucide'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import type { UiButtonShape }      from './button.variants'
import type { UiButtonSize }       from './button.variants'
import type { UiButtonVariant }    from './button.variants'
import { buttonVariants }          from './button.variants'

@Component({
  selector: 'ui-button, button[ui-button], a[ui-button]',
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
    'data-slot': 'button',
    '[class]': 'classes()',
    '[attr.data-disabled]': 'isNotInsideOfButtonOrLink() && disabled() || null',
    '[attr.data-icon-only]': 'iconOnly() || null',
    '[attr.data-size]': 'size()',
    '[attr.data-variant]': 'variant()',
    '[attr.aria-disabled]': 'isNotInsideOfButtonOrLink() && disabled() || null',
    '[attr.disabled]': 'isNotInsideOfButtonOrLink() && disabled() ? "" : null',
    '[attr.role]': 'isNotInsideOfButtonOrLink() ? "button" : null',
    '[attr.tabindex]': 'isNotInsideOfButtonOrLink() ? "0" : null',
  },
  exportAs: 'uiButton',
})
export class UiButton implements OnDestroy {
  private readonly elementRef = inject(ElementRef<HTMLElement>)

  readonly variant = input<UiButtonVariant>('default')
  readonly size = input<UiButtonSize>('default')
  readonly shape = input<UiButtonShape>('default')
  readonly class = input<ClassValue>('')
  readonly loading = input(false, { transform: booleanAttribute })
  readonly disabled = input(false, { transform: booleanAttribute })

  private readonly iconOnlyState = signal(false)
  readonly iconOnly = this.iconOnlyState.asReadonly()

  private _mutationObserver: MutationObserver | null = null

  constructor() {
    afterNextRender(() => {
      if (typeof window === 'undefined' || typeof MutationObserver === 'undefined') {
        return
      }

      const check = () => {
        const el = this.elementRef.nativeElement
        const hasIcon = el.querySelector('ng-icon') !== null
        const children = Array.from<Node>(el.childNodes)
        const hasText = children.some(node => {
          if (node.nodeType === 3) {
            return node.textContent?.trim() !== ''
          }
          if (node.nodeType === 1) {
            const element = node as HTMLElement
            if (element.matches('ng-icon')) {
              return false
            }
            return element.textContent?.trim() !== ''
          }
          return false
        })

        this.iconOnlyState.set(hasIcon && !hasText)
      }

      check()
      this._mutationObserver = new MutationObserver(check)
      this._mutationObserver.observe(this.elementRef.nativeElement, {
        childList: true,
        characterData: true,
        subtree: true,
      })
    })
  }

  ngOnDestroy(): void {
    if (this._mutationObserver) {
      this._mutationObserver.disconnect()
      this._mutationObserver = null
    }
  }

  protected readonly classes = computed(() =>
    mergeClasses(
      buttonVariants({
        variant: this.variant(),
        size: this.size(),
        shape: this.shape(),
        loading: this.loading(),
        disabled: this.disabled(),
      }),
      this.class(),
    ),
  )

  protected readonly isNotInsideOfButtonOrLink = computed(() => {
    // Reads no signal, so it runs once: a later move to another parent is not seen.
    const element = this.elementRef.nativeElement
    if (element.parentElement) {
      const { tagName } = element.parentElement
      return tagName !== 'BUTTON' && tagName !== 'A'
    }
    return true
  })
}
