/** Inkstone branding for the shared Web and Desktop client. */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import { inkstoneTokens } from './tokens.ts'
import { InkstoneMark, InkstoneName, WelcomeArtwork } from './Brand.tsx'

/** Required slot registry, shared translations and palette owner. */
export const inject = ['slots', 'locale', 'theme']

/**
 * Install reversible theme tokens and fill the available branding slots.
 * @param ctx - Client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.theme.overrideTokens('ui-brand-inkstone', inkstoneTokens), 'ui-brand-inkstone: theme')
  ctx.slots.inject('sidebar.brand.mark', () =>
    ctx.slots.inject('sidebar.brand.name', function* () {
      yield ctx.slots.register({ name: 'sidebar.brand.mark' }, InkstoneMark)
      yield ctx.slots.register({ name: 'sidebar.brand.name', locale: 'common' }, InkstoneName)
    }))
  ctx.slots.inject('conversation.hero.brand.mark', () => ctx.slots.register({ name: 'conversation.hero.brand.mark' }, WelcomeArtwork))
}
