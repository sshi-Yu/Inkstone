/** Inkstone branding for the shared Web and Desktop client. */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-theme/client'
import { InkstoneMark, InkstoneName, WelcomeArtwork } from './Brand.tsx'

/** Required slot registry, shared translations and palette owner. */
export const inject = ['slots', 'locale', 'theme']

/**
 * Install a reversible palette and fill the available branding slots.
 * @param ctx - Client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.theme.overrideTokens('ui-brand-inkstone', {
    '--dsw-alias-bg-base': { light: '#f6f6f2', dark: '#191c1b' },
    '--dsw-alias-bg-layer-1': { light: '#ffffff', dark: '#242826' },
    '--dsw-alias-label-primary': { light: '#202824', dark: '#eeefe9' },
    '--dsw-alias-label-secondary': { light: '#565f5a', dark: '#bdc6c0' },
    '--dsw-alias-brand-primary': { light: '#b4432d', dark: '#f08064' },
  }), 'ui-brand-inkstone: palette')
  ctx.slots.inject('sidebar.brand.mark', () =>
    ctx.slots.inject('sidebar.brand.name', function* () {
      yield ctx.slots.register({ name: 'sidebar.brand.mark' }, InkstoneMark)
      yield ctx.slots.register({ name: 'sidebar.brand.name', locale: 'common' }, InkstoneName)
    }))
  ctx.slots.inject('conversation.hero.brand.mark', () => ctx.slots.register({ name: 'conversation.hero.brand.mark' }, WelcomeArtwork))
}
