/** Ink branding for the shared Web and Desktop client. */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type { ShortcutCommandId } from '@deepseek-ai/dsh-client-shortcuts/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { FloatingChat } from './floating-chat/FloatingChat.tsx'
import { chatLocales } from './floating-chat/locales.ts'
import { readChatPreference, type ChatPreference } from './floating-chat/geometry.ts'
import { inkstoneTokens } from './tokens.ts'
import { InkstoneMark, InkstoneName, WelcomeArtwork } from './Brand.tsx'

/** Slot registry, translations, palette and keyboard commands. */
export const inject = ['slots', 'locale', 'theme', 'shortcuts']

/**
 * Install reversible theme tokens and fill the available branding slots.
 * @param ctx - Client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.theme.overrideTokens('ui-brand-inkstone', inkstoneTokens), 'ui-brand-inkstone: theme')
  ctx.effect(() => ctx.locale.register('ink.chat', chatLocales), 'ui-brand-inkstone: chat labels')
  const translate = ctx.locale.bind('ink.chat')
  ctx.slots.inject('shell.main.frame', function* () {
    const saved = createSnapshotStore<unknown>(null, { persist: { name: 'ink.preview.chat.v1' } })
    const preference = createSnapshotStore(readChatPreference(saved.getSnapshot()))
    const desktop = { code: 'KeyJ', modifiers: ['primary'] } as const
    const web = { code: 'KeyJ', modifiers: ['primary', 'alt'] } as const
    yield ctx.shortcuts.register({
      id: 'ink.chat.toggle' as ShortcutCommandId,
      label: () => translate('toggle'), aliases: ['floating chat', 'preview conversation'],
      defaults: { 'desktop:macos': desktop, 'desktop:windows': desktop, 'desktop:linux': desktop, 'web:macos': web, 'web:windows': web },
      regions: ['page', 'editable'], modals: [],
      resolve: ({ modal, target }) => {
        const button = target?.ownerDocument.querySelector<HTMLButtonElement>('[data-ink-chat-toggle]')
        if (modal !== null || !button || button.closest('[inert]')) return { status: 'pass' }
        return { status: 'handled', run: () => { button.click() } }
      },
    })
    yield ctx.slots.register({
      name: 'shell.main.frame', id: 'ink.chat', locale: 'ink.chat',
      inject: () => ({
        hooks: { chatPreference: preference },
        saveChat: (next: ChatPreference) => { preference.set(next); saved.set(next) },
      }),
    }, FloatingChat)
  })
  ctx.slots.inject('sidebar.brand.mark', () =>
    ctx.slots.inject('sidebar.brand.name', function* () {
      yield ctx.slots.register({ name: 'sidebar.brand.mark' }, InkstoneMark)
      yield ctx.slots.register({ name: 'sidebar.brand.name', locale: 'common' }, InkstoneName)
    }))
  ctx.slots.inject('conversation.hero.brand.mark', () => ctx.slots.register({ name: 'conversation.hero.brand.mark' }, WelcomeArtwork))
}
