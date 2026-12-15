import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { TemplateRef }        from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { contentChild }            from '@angular/core'
import { input }                   from '@angular/core'
import type { SafeUrl }            from '@angular/platform-browser'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { UiStringTemplateOutlet }  from '../../core'
import { mergeClasses }            from '../../utils/merge-classes'
import { UiAvatar }                from '../avatar/avatar'
import { UiBubble }                from '../bubble/bubble'
import type { UiBubbleVariant }    from '../bubble/bubble.variants'
import type { UiMessageAlign }     from './message.variants'
import { messageAvatarVariants }   from './message.variants'
import { messageContentVariants }  from './message.variants'
import { messageFooterVariants }   from './message.variants'
import { messageGroupVariants }    from './message.variants'
import { messageHeaderVariants }   from './message.variants'
import { messageVariants }         from './message.variants'

@Component({
  selector: 'ui-message-group, [ui-message-group]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'message-group',
    '[class]': 'classes()',
  },
  exportAs: 'uiMessageGroup',
})
export class UiMessageGroup {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(messageGroupVariants(), this.class()))
}

@Component({
  selector: 'ui-message-avatar, [ui-message-avatar]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'message-avatar',
    '[class]': 'classes()',
  },
  exportAs: 'uiMessageAvatar',
})
export class UiMessageAvatar {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(messageAvatarVariants(), this.class()))
}

@Component({
  selector: 'ui-message-header, [ui-message-header]',
  imports: [UiStringTemplateOutlet],
  template: `
    @if (header(); as header) {
      <ng-container *uiStringTemplateOutlet="header">{{ header }}</ng-container>
    }
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'message-header',
    '[class]': 'classes()',
  },
  exportAs: 'uiMessageHeader',
})
export class UiMessageHeader {
  readonly class = input<ClassValue>('')
  readonly header = input<string | TemplateRef<void>>()

  protected readonly classes = computed(() => mergeClasses(messageHeaderVariants(), this.class()))
}

@Component({
  selector: 'ui-message-footer, [ui-message-footer]',
  imports: [UiStringTemplateOutlet],
  template: `
    @if (footer(); as footer) {
      <ng-container *uiStringTemplateOutlet="footer">{{ footer }}</ng-container>
    }
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'message-footer',
    '[class]': 'classes()',
  },
  exportAs: 'uiMessageFooter',
})
export class UiMessageFooter {
  readonly class = input<ClassValue>('')
  readonly footer = input<string | TemplateRef<void>>()

  protected readonly classes = computed(() => mergeClasses(messageFooterVariants(), this.class()))
}

@Component({
  selector: 'ui-message-content, [ui-message-content]',
  // Header first and footer last, whatever order the template writes them in, so the reading order holds.
  template: `
    <ng-content select="ui-message-header, [ui-message-header]" />
    <ng-content />
    <ng-content select="ui-message-footer, [ui-message-footer]" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'message-content',
    '[class]': 'classes()',
  },
  exportAs: 'uiMessageContent',
})
export class UiMessageContent {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(messageContentVariants(), this.class()))
}

@Component({
  selector: 'ui-message, [ui-message]',
  imports: [
    UiAvatar,
    UiBubble,
    UiMessageAvatar,
    UiMessageContent,
    UiMessageFooter,
    UiMessageHeader,
  ],
  template: `
    <ng-content select="ui-message-avatar, [ui-message-avatar]" />
    @if (!hasAvatar() && (src() || fallback())) {
      <ui-message-avatar>
        <ui-avatar [src]="src()" [alt]="alt()" [fallback]="fallback()" />
      </ui-message-avatar>
    }

    <ng-content select="ui-message-content, [ui-message-content]" />
    @if (!hasContent()) {
      <ui-message-content>
        @if (header()) {
          <ui-message-header [header]="header()" />
        }
        <ui-bubble [variant]="variant()">
          <ng-content />
        </ui-bubble>
        @if (footer()) {
          <ui-message-footer [footer]="footer()" />
        }
      </ui-message-content>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'message',
    '[attr.data-align]': 'align()',
    '[class]': 'classes()',
  },
  exportAs: 'uiMessage',
})
export class UiMessage {
  readonly class = input<ClassValue>('')
  readonly align = input<UiMessageAlign>('start')

  // Without a projected `ui-message-content` the message builds the bubble, header and footer from these inputs;
  // with one, `variant`, `header` and `footer` do not apply. `src` and `fallback` always do, unless a
  // `ui-message-avatar` is projected.
  readonly variant = input<UiBubbleVariant>('default')
  readonly src = input<string | SafeUrl>('')
  readonly alt = input<string>('')
  readonly fallback = input<string>('')
  readonly header = input<string | TemplateRef<void>>()
  readonly footer = input<string | TemplateRef<void>>()

  private readonly projectedAvatar = contentChild(UiMessageAvatar, { descendants: false })
  private readonly projectedContent = contentChild(UiMessageContent, { descendants: false })

  protected readonly hasAvatar = computed(() => !!this.projectedAvatar())
  protected readonly hasContent = computed(() => !!this.projectedContent())
  protected readonly classes = computed(() => mergeClasses(messageVariants(), this.class()))
}
