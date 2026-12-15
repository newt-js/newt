import { ChangeDetectionStrategy }       from '@angular/core'
import { Component }                     from '@angular/core'
import { signal }                        from '@angular/core'
import { By }                            from '@angular/platform-browser'
import { fireEvent }                     from '@testing-library/angular'
import { render }                        from '@testing-library/angular'
import { screen }                        from '@testing-library/angular'
// --------------------------------------------------------
import { UiAttachmentImports }           from './attachment.imports'
import type { UiAttachmentMediaVariant } from './attachment.variants'
import type { UiAttachmentOrientation }  from './attachment.variants'
import type { UiAttachmentSize }         from './attachment.variants'
import type { UiAttachmentState }        from './attachment.variants'
import { UiAttachmentAction }            from './index'
import { UiAttachmentGroup }             from './index'

@Component({
  imports: [...UiAttachmentImports],
  template: `
    <ui-attachment [state]="state()" [size]="size()" [orientation]="orientation()" class="p-8">
      <ui-attachment-media [variant]="media()">Media</ui-attachment-media>
      <ui-attachment-content>
        <ui-attachment-title>Report.pdf</ui-attachment-title>
        <ui-attachment-description>{{ state() }}</ui-attachment-description>
        <ui-attachment state="done">
          <ui-attachment-title>Nested.txt</ui-attachment-title>
        </ui-attachment>
      </ui-attachment-content>
      <ui-attachment-actions><button ui-attachment-action aria-label="Remove">×</button></ui-attachment-actions>
      <button ui-attachment-trigger aria-label="Preview"></button>
    </ui-attachment>
    <ui-attachment>
      <ui-attachment-media>Default media</ui-attachment-media>
      <ui-attachment-title>Sibling.txt</ui-attachment-title>
    </ui-attachment>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class Composition {
  readonly state = signal<UiAttachmentState>('done')
  readonly size = signal<UiAttachmentSize>('default')
  readonly orientation = signal<UiAttachmentOrientation>('horizontal')
  readonly media = signal<UiAttachmentMediaVariant>('icon')
}

describe('attachment composition', () => {
  it('exports nine parts and projects every slot with defaults', async () => {
    expect(UiAttachmentImports).toHaveLength(9)
    const { container } = await render(Composition)
    const root = container.querySelector('ui-attachment')!
    expect(root).toHaveAttribute('data-state', 'done')
    expect(root).toHaveAttribute('data-size', 'default')
    expect(root).toHaveAttribute('data-orientation', 'horizontal')
    expect(root).not.toHaveAttribute('aria-busy')
    expect(container.querySelector('ui-attachment-media')).toHaveAttribute('data-variant', 'icon')
    const unbound = container.querySelectorAll('ui-attachment')[2]
    expect(unbound).toHaveAttribute('data-state', 'done')
    expect(unbound).toHaveAttribute('data-size', 'default')
    expect(unbound).toHaveAttribute('data-orientation', 'horizontal')
    expect(screen.getByText('Default media')).toHaveAttribute('data-variant', 'icon')
    for (const slot of ['attachment', 'media', 'content', 'title', 'description', 'actions', 'action', 'trigger']) {
      expect(
        container.querySelector(`[data-slot="${slot === 'attachment' ? slot : `attachment-${slot}`}"]`),
      ).not.toBeNull()
    }
    expect(screen.getByRole('button', { name: 'Remove' })).toHaveAttribute('data-size', 'icon-xs')
    expect(root).toHaveClass('p-8')
    expect(root).not.toHaveClass('p-2')
  })

  it('updates all 60 state/size/orientation/media combinations and clears stale busy styling', async () => {
    const { fixture, container } = await render(Composition)
    const root = container.querySelector('ui-attachment')!
    const title = container.querySelector('ui-attachment-title')!
    const stateClasses = {
      idle: 'data-[state=idle]:border-dashed',
      uploading: 'border',
      processing: 'border',
      error: 'data-[state=error]:border-destructive/30',
      done: 'border',
    }
    const sizeClasses = { default: 'gap-2', sm: 'gap-2.5', xs: 'gap-1.5' }
    for (const state of ['uploading', 'processing', 'error', 'idle', 'done'] as const) {
      fixture.componentInstance.state.set(state)
      for (const size of ['default', 'sm', 'xs'] as const) {
        fixture.componentInstance.size.set(size)
        for (const orientation of ['horizontal', 'vertical'] as const) {
          fixture.componentInstance.orientation.set(orientation)
          for (const media of ['icon', 'image'] as const) {
            fixture.componentInstance.media.set(media)
            fixture.detectChanges()
            expect(root).toHaveAttribute('data-state', state)
            expect(root).toHaveAttribute('data-size', size)
            expect(root).toHaveAttribute('data-orientation', orientation)
            expect(root).toHaveClass(
              stateClasses[state],
              sizeClasses[size],
              orientation === 'vertical' ? 'flex-col' : 'items-center',
            )
            expect(container.querySelector('ui-attachment-media')).toHaveAttribute('data-variant', media)
            expect(container.querySelector('ui-attachment-media')).toHaveClass(
              media === 'image' ? 'opacity-60' : 'w-10',
            )
            expect(title.classList.contains('shimmer')).toBe(state === 'uploading' || state === 'processing')
            expect(root.getAttribute('aria-busy')).toBe(
              state === 'uploading' || state === 'processing' ? 'true' : null,
            )
            expect(screen.getByText('Nested.txt')).not.toHaveClass('shimmer')
            expect(screen.getByText('Sibling.txt')).not.toHaveClass('shimmer')
          }
        }
      }
    }
  })

  it('keeps inherited loading projection and disconnects its observer on destroy', async () => {
    const { fixture, container } = await render(
      '<button ui-attachment-action loading aria-label="Loading">Wait</button>',
      { imports: [...UiAttachmentImports] },
    )
    expect(container.querySelector('ng-icon')).not.toBeNull()
    expect(screen.getByRole('button')).toHaveClass('opacity-50')
    const action = fixture.debugElement.query(By.directive(UiAttachmentAction))
      .componentInstance as UiAttachmentAction
    const disconnect = jest.fn()
    Object.assign(action, { _mutationObserver: { disconnect } })
    const onClick = jest.spyOn(action, 'onClick')
    const button = screen.getByRole('button')
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
    fixture.destroy()
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('allows local classes on each part to override defaults', async () => {
    const { container } = await render(
      `
      <ui-attachment-group aria-label="Files" class="gap-8">
        <ui-attachment class="p-8">
          <ui-attachment-media class="size-20">Media</ui-attachment-media>
          <ui-attachment-content class="gap-8"><ui-attachment-title class="font-bold">Title</ui-attachment-title><ui-attachment-description class="text-primary">Description</ui-attachment-description></ui-attachment-content>
          <ui-attachment-actions class="z-30"><button ui-attachment-action class="z-40 size-12">Action</button></ui-attachment-actions>
          <button ui-attachment-trigger class="z-0" aria-label="Preview"></button>
        </ui-attachment>
      </ui-attachment-group>`,
      { imports: [...UiAttachmentImports] },
    )
    for (const [slot, added, removed] of [
      ['group', 'gap-8', 'gap-3'],
      ['media', 'size-20', 'size-10'],
      ['content', 'gap-8', 'gap-1'],
      ['title', 'font-bold', 'font-medium'],
      ['description', 'text-primary', 'text-muted-foreground'],
      ['actions', 'z-30', 'z-20'],
      ['action', 'z-40', 'z-20'],
      ['trigger', 'z-0', 'z-10'],
    ]) {
      const element = container.querySelector(`[data-slot="attachment-${slot}"]`)!
      expect(element).toHaveClass(added)
      expect(element).not.toHaveClass(removed)
    }
  })
})

@Component({
  imports: [...UiAttachmentImports],
  template: `
    <button
      ui-attachment-action
      [disabled]="nativeDisabled()"
      [disabled]="disabled()"
      [type]="type()"
      tabindex="3"
      (click)="actions = actions + 1"
    >
      Bound
    </button>
    <button ui-attachment-action disabled>Static</button>
    <button ui-attachment-action>Default</button>
    <button ui-attachment-action type="reset">Reset</button>
    <a
      ui-attachment-action
      href="#file"
      target="_blank"
      download="file.pdf"
      [disabled]="disabled()"
      tabindex="2"
      (click)="links = links + 1; $event.preventDefault()"
    >
      Download
    </a>
    <ui-attachment>
      <ui-attachment-content><ui-attachment-title>Preview.pdf</ui-attachment-title></ui-attachment-content>
      <button ui-attachment-trigger aria-label="Preview" (click)="previews = previews + 1"></button>
      <ui-attachment-actions>
        <button ui-attachment-action aria-label="Remove" (click)="actions = actions + 1">×</button>
      </ui-attachment-actions>
    </ui-attachment>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NativeActions {
  readonly nativeDisabled = signal(false)
  readonly disabled = signal(false)
  readonly type = signal<'button' | 'submit' | 'reset'>('submit')
  actions = 0
  links = 0
  previews = 0
}

describe('attachment native interactions', () => {
  it('preserves static and dynamic disabled, native types, and consumer tab order', async () => {
    const { fixture } = await render(NativeActions)
    const bound = screen.getByRole('button', { name: 'Bound' })
    expect(bound).toHaveAttribute('type', 'submit')
    expect(bound).toHaveAttribute('tabindex', '3')
    expect(bound).not.toHaveAttribute('role')
    expect(screen.getByRole('button', { name: 'Static' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Default' })).toHaveAttribute('type', 'button')
    expect(screen.getByRole('button', { name: 'Reset' })).toHaveAttribute('type', 'reset')
    fixture.componentInstance.nativeDisabled.set(true)
    fixture.detectChanges()
    expect(bound).toBeDisabled()
    fixture.componentInstance.nativeDisabled.set(false)
    fixture.componentInstance.disabled.set(true)
    fixture.componentInstance.type.set('reset')
    fixture.detectChanges()
    expect(bound).toBeDisabled()
    expect(bound).toHaveAttribute('type', 'reset')
    fixture.componentInstance.disabled.set(false)
    fixture.detectChanges()
    expect(bound).toBeEnabled()
    fireEvent.click(bound)
    expect(fixture.componentInstance.actions).toBe(1)
  })

  it('preserves links and blocks disabled link click/Enter/Space before consumer handlers', async () => {
    const { fixture } = await render(NativeActions)
    const link = screen.getByRole('link', { name: 'Download' })
    expect(link).toHaveAttribute('href', '#file')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('download', 'file.pdf')
    expect(link).toHaveAttribute('tabindex', '2')
    expect(link).not.toHaveAttribute('type')
    expect(link).not.toHaveAttribute('role')
    fixture.componentInstance.disabled.set(true)
    fixture.detectChanges()
    expect(link).toHaveAttribute('aria-disabled', 'true')
    expect(link).toHaveAttribute('tabindex', '-1')
    expect(fireEvent.click(link)).toBe(false)
    expect(fireEvent.keyDown(link, { key: 'Enter' })).toBe(false)
    expect(fireEvent.keyDown(link, { key: ' ' })).toBe(false)
    expect(fixture.componentInstance.links).toBe(0)
    fixture.componentInstance.disabled.set(false)
    fixture.detectChanges()
    expect(link).not.toHaveAttribute('aria-disabled')
    expect(link).toHaveAttribute('tabindex', '2')
    fireEvent.click(link)
    expect(fixture.componentInstance.links).toBe(1)
  })

  it('keeps overlay and action activation separate and does not synthesize a root click', async () => {
    const { fixture, container } = await render(NativeActions)
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(fixture.componentInstance.actions).toBe(1)
    expect(fixture.componentInstance.previews).toBe(0)
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }))
    expect(fixture.componentInstance.previews).toBe(1)
    fireEvent.click(container.querySelector('ui-attachment-title')!)
    expect(fixture.componentInstance.previews).toBe(1)
    expect(screen.getByRole('button', { name: 'Preview' })).toHaveClass('z-10')
    expect(container.querySelector('ui-attachment-actions')).toHaveClass('z-20')
  })

  it('preserves trigger native type, link attributes and button disabled', async () => {
    await render(
      '<button ui-attachment-trigger type="submit" disabled aria-label="Submit"></button><a ui-attachment-trigger href="#preview" target="_blank" download="preview.pdf" aria-label="Preview"></a>',
      { imports: [...UiAttachmentImports] },
    )
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit')
    expect(screen.getByRole('button')).toBeDisabled()
    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('href', '#preview')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('download', 'preview.pdf')
    expect(link).not.toHaveAttribute('type')
  })
})

describe('attachment group', () => {
  it('is named/focusable and scrolls by the current viewport only for host arrows', async () => {
    const { fixture } = await render(
      '<ui-attachment-group aria-label="Files"><ui-attachment><button ui-attachment-action>Nested</button><input aria-label="Caption" /><a href="#file">Link</a><div contenteditable="true">Edit</div><ui-attachment-group aria-label="Nested group"></ui-attachment-group></ui-attachment></ui-attachment-group>',
      { imports: [...UiAttachmentImports] },
    )
    const group = screen.getByRole('group', { name: 'Files' })
    const scrollBy = jest.fn()
    Object.defineProperties(group, {
      clientWidth: { value: 300, configurable: true },
      scrollWidth: { value: 900, configurable: true },
      scrollBy: { value: scrollBy },
    })
    expect(group).toHaveAttribute('tabindex', '0')
    expect(group).toHaveClass('overflow-x-auto', 'snap-x', 'snap-mandatory')
    expect(group).toHaveClass('*:data-[slot=attachment]:snap-start')
    expect(fireEvent.keyDown(group, { key: 'ArrowRight' })).toBe(false)
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 300, behavior: 'auto' })
    expect(fireEvent.keyDown(group, { key: 'ArrowLeft' })).toBe(false)
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -300, behavior: 'auto' })
    Object.defineProperty(group, 'clientWidth', { value: 180, configurable: true })
    fireEvent.keyDown(group, { key: 'ArrowRight' })
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 180, behavior: 'auto' })
    scrollBy.mockClear()
    for (const target of Array.from(
      group.querySelectorAll('button, input, a, [contenteditable], ui-attachment-group'),
    )) {
      expect(fireEvent.keyDown(target, { key: 'ArrowRight' })).toBe(true)
    }
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
      expect(fireEvent.keyDown(group, { key: 'ArrowRight', [modifier]: true })).toBe(true)
    }
    expect(fireEvent.keyDown(group, { key: 'Home' })).toBe(true)
    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true })
    event.preventDefault()
    group.dispatchEvent(event)
    expect(scrollBy).not.toHaveBeenCalled()
    const component = fixture.debugElement.query(By.directive(UiAttachmentGroup))
      .componentInstance as UiAttachmentGroup
    component.onKeyDown(event)
    expect(scrollBy).not.toHaveBeenCalled()
  })

  it('leaves empty, nonoverflow and zero-width groups untouched after removal', async () => {
    await render('<ui-attachment-group aria-label="Files"><ui-attachment>File</ui-attachment></ui-attachment-group>', {
      imports: [...UiAttachmentImports],
    })
    const group = screen.getByRole('group')
    const scrollBy = jest.fn()
    Object.defineProperties(group, {
      clientWidth: { value: 0, configurable: true },
      scrollWidth: { value: 900, configurable: true },
      scrollBy: { value: scrollBy },
    })
    expect(fireEvent.keyDown(group, { key: 'ArrowRight' })).toBe(true)
    Object.defineProperties(group, {
      clientWidth: { value: 900, configurable: true },
      scrollWidth: { value: 900, configurable: true },
    })
    expect(fireEvent.keyDown(group, { key: 'ArrowLeft' })).toBe(true)
    Object.defineProperty(group, 'clientWidth', { value: 300, configurable: true })
    group.replaceChildren()
    expect(fireEvent.keyDown(group, { key: 'ArrowRight' })).toBe(true)
    expect(scrollBy).not.toHaveBeenCalled()
  })
})
