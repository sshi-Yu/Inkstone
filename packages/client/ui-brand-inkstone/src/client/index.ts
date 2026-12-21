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
    // Surfaces — clear depth hierarchy: recessed sidebar < base chat < raised preview < crisp composer.
    '--dsw-alias-bg-base': { light: '#f2f2ed', dark: '#161817' },
    '--dsw-alias-bg-layer-1': { light: '#fafaf7', dark: '#1f2320' },
    '--dsw-alias-bg-layer-2': { light: '#ffffff', dark: '#252a27' },
    '--dsw-alias-bg-layer-3': { light: '#f4f4ef', dark: '#2c312e' },
    '--dsw-alias-bg-module-platform': { light: '#e8e8e0', dark: '#242926' },
    '--dsw-alias-bg-multi-select': { light: '#e8e8e0', dark: '#242926' },
    '--dsw-alias-bg-overlay': { light: '#e5e5dc', dark: '#303632' },
    '--dsw-alias-bg-document-preview': { light: '#eaeae3', dark: '#161817' },
    '--dsw-alias-bg-document-selection': { light: 'rgba(179, 66, 43, 0.20)', dark: 'rgba(224, 118, 90, 0.26)' },
    '--dsw-alias-bg-skeleton': { light: 'rgba(30, 37, 33, 0.045)', dark: 'rgba(236, 238, 232, 0.06)' },
    '--dsw-alias-bg-mask-1': { light: 'rgba(20, 24, 21, 0.22)', dark: 'rgba(0, 0, 0, 0.52)' },
    '--dsw-alias-bg-mask-2': { light: 'rgba(20, 24, 21, 0.10)', dark: 'rgba(0, 0, 0, 0.22)' },
    '--dsw-alias-bg-mask-drop': { light: 'rgba(242, 242, 237, 0.78)', dark: 'rgba(22, 24, 23, 0.74)' },

    // Ink / typography hierarchy.
    '--dsw-alias-label-primary': { light: '#1e2521', dark: '#eceee8' },
    '--dsw-alias-label-primary-dimmed': { light: '#2a322d', dark: '#d6dcd6' },
    '--dsw-alias-label-primary-bluish': { light: '#9d3621', dark: '#f29e86' },
    '--dsw-alias-label-primary-inverted': { light: '#fafaf7', dark: '#1b1f1c' },
    '--dsw-alias-label-primary-foreground': { light: '#fafaf7', dark: '#161817' },
    '--dsw-alias-label-secondary': { light: '#505853', dark: '#b4bcb5' },
    '--dsw-alias-label-tertiary': { light: '#6f7872', dark: '#879189' },
    '--dsw-alias-label-caption': { light: '#8f9790', dark: '#69726b' },
    '--dsw-alias-label-dimmed': { light: '#bcc1ba', dark: '#4a524c' },
    '--dsw-alias-label-document-preview': { light: '#505853', dark: '#b4bcb5' },
    '--dsw-alias-label-on-color': { light: '#ffffff', dark: '#ffffff' },
    '--dsw-alias-label-shimmer': { light: 'rgba(30, 37, 33, 0.30)', dark: 'rgba(236, 238, 232, 0.42)' },
    '--dsw-alias-label-deep-diving': { light: '#9d3621', dark: '#e68c72' },
    '--dsw-alias-label-deep-diving-shimmer': { light: 'rgba(179, 66, 43, 0.35)', dark: 'rgba(240, 148, 123, 0.65)' },
    '--dsw-alias-menu-icon': { light: '#3a423d', dark: '#d6dcd6' },

    // Warm mineral hairline borders (no cold blue bias).
    '--dsw-alias-border-l1': { light: 'rgba(30, 37, 33, 0.05)', dark: 'rgba(236, 238, 232, 0.055)' },
    '--dsw-alias-border-l2': { light: 'rgba(30, 37, 33, 0.085)', dark: 'rgba(236, 238, 232, 0.095)' },
    '--dsw-alias-border-l2-darkmode-thin': { light: 'rgba(30, 37, 33, 0.085)', dark: 'rgba(236, 238, 232, 0.065)' },
    '--dsw-alias-border-l3': { light: 'rgba(30, 37, 33, 0.115)', dark: 'rgba(236, 238, 232, 0.13)' },
    '--dsw-alias-border-l4': { light: 'rgba(30, 37, 33, 0.155)', dark: 'rgba(236, 238, 232, 0.175)' },
    '--dsw-alias-border-selected': { light: 'rgba(179, 66, 43, 0.38)', dark: 'rgba(224, 118, 90, 0.45)' },
    '--dsw-alias-appearance-selected-border': { light: '#505853', dark: '#879189' },
    '--dsw-alias-appearance-selected-fill': { light: 'rgba(30, 37, 33, 0.08)', dark: 'rgba(236, 238, 232, 0.10)' },

    // Brand & interactive accent — restrained vermilion seal replacing all DeepSeek blue defaults.
    '--dsw-alias-brand-primary': { light: '#b3422b', dark: '#e0765a' },
    '--dsw-alias-brand-primary-invert': { light: '#1e2521', dark: '#eceee8' },
    '--dsw-alias-brand-primary-new-colorprimary-new-color': { light: '#b3422b', dark: '#e0765a' },
    '--dsw-alias-brand-text': { light: '#1e2521', dark: '#eceee8' },
    '--dsw-alias-state-business-primary': { light: '#b3422b', dark: '#e0765a' },
    '--dsw-alias-state-business-tertiary': { light: 'rgba(179, 66, 43, 0.09)', dark: 'rgba(224, 118, 90, 0.14)' },
    '--dsw-alias-link': { light: '#a63a24', dark: '#ec886d' },
    '--dsw-alias-trajectory-accent': { light: '#b3422b', dark: '#e0765a' },
    '--dsw-alias-toast-action': { light: '#f0947b', dark: '#f0947b' },

    // Buttons & controls.
    '--dsw-alias-button-primary-fill': { light: '#1e2521', dark: '#eceee8' },
    '--dsw-alias-button-primary-hover': { light: '#333b36', dark: '#d8ddd6' },
    '--dsw-alias-button-primary-dimmed': { light: '#e4e4dc', dark: '#2e3330' },
    '--dsw-alias-button-info-fill': { light: '#b3422b', dark: '#d15d44' },
    '--dsw-alias-button-info-hover': { light: '#9d3621', dark: '#de6c53' },
    '--dsw-alias-button-contrast-fill': { light: '#444c47', dark: '#eceee8' },
    '--dsw-alias-button-elevated-fill': { light: 'rgba(255, 255, 255, 0.66)', dark: 'rgba(236, 238, 232, 0.06)' },
    '--dsw-alias-button-floating-fill': { light: '#fafaf7', dark: '#252a27' },
    '--dsw-alias-button-floating-hover': { light: '#ffffff', dark: '#2e3430' },
    '--dsw-alias-button-ghost-active-fill': { light: 'rgba(30, 37, 33, 0.08)', dark: 'rgba(236, 238, 232, 0.10)' },
    '--dsw-alias-button-ghost-active-hover': { light: 'rgba(30, 37, 33, 0.12)', dark: 'rgba(236, 238, 232, 0.14)' },
    '--dsw-alias-button-ghost-active-border': { light: 'rgba(30, 37, 33, 0.24)', dark: 'rgba(236, 238, 232, 0.28)' },

    // Interactive fills.
    '--dsw-alias-interactive-bg-hover': { light: 'rgba(30, 37, 33, 0.055)', dark: 'rgba(236, 238, 232, 0.065)' },
    '--dsw-alias-interactive-bg-active': { light: 'rgba(30, 37, 33, 0.095)', dark: 'rgba(236, 238, 232, 0.115)' },
    '--dsw-alias-interactive-bg-hover-accent': { light: 'rgba(30, 37, 33, 0.13)', dark: 'rgba(236, 238, 232, 0.17)' },
    '--dsw-alias-interactive-bg-hover-solid': { light: '#e4e4dc', dark: '#2f3431' },
    '--dsw-alias-interactive-bg-hover-danger': { light: 'rgba(196, 43, 28, 0.07)', dark: 'rgba(242, 90, 90, 0.15)' },

    // Cards, markdown, tags & turn controls.
    '--dsw-alias-settings-card-fill': { light: '#fafaf7', dark: '#222623' },
    '--dsw-alias-settings-card-stroke': { light: 'rgba(30, 37, 33, 0.09)', dark: 'rgba(236, 238, 232, 0.11)' },
    '--dsw-alias-card-fill': { light: '#fafaf7', dark: '#222623' },
    '--dsw-alias-card-fill-hover': { light: '#efefea', dark: '#292e2b' },
    '--dsw-alias-markdown-citation': { light: '#e7e7df', dark: '#2b302d' },
    '--dsw-alias-markdown-code-block': { light: '#f8f8f3', dark: '#1c201d' },
    '--dsw-alias-markdown-code-block-banner': { light: '#efefea', dark: '#222623' },
    '--dsw-alias-markdown-code-segment-selected': { light: '#ffffff', dark: '#2e3430' },
    '--dsw-alias-markdown-code-segment-unselected': { light: '#e9e9e2', dark: '#1e2220' },
    '--dsw-alias-markdown-inline-code': { light: '#e9e9e2', dark: '#272c29' },
    '--dsw-alias-markdown-placeholder': { light: '#ecece5', dark: '#242926' },
    '--dsw-alias-markdown-tag': { light: '#ecece4', dark: '#292e2b' },
    '--dsw-alias-turn-trigger-bg': { light: '#eaeae2', dark: 'rgba(236, 238, 232, 0.06)' },
    '--dsw-alias-turn-trigger-bg-hover': { light: '#e1e1d8', dark: 'rgba(236, 238, 232, 0.11)' },

    // Scrollbars matching warm mineral ground.
    '--dsw-alias-scrollbar-bg-l1': { light: 'rgba(30, 37, 33, 0.14)', dark: 'rgba(236, 238, 232, 0.14)' },
    '--dsw-alias-scrollbar-bg-l2': { light: 'rgba(30, 37, 33, 0.16)', dark: 'rgba(236, 238, 232, 0.18)' },
    '--dsw-alias-scrollbar-hover-l1': { light: 'rgba(30, 37, 33, 0.26)', dark: 'rgba(236, 238, 232, 0.26)' },
    '--dsw-alias-scrollbar-hover-l2': { light: 'rgba(30, 37, 33, 0.28)', dark: 'rgba(236, 238, 232, 0.30)' },

    // Toasts, tooltips & hovercards.
    '--dsw-alias-toast-bg': { light: '#262d29', dark: '#2e3430' },
    '--dsw-alias-toast-label': { light: '#f4f4ef', dark: '#eceee8' },
    '--dsw-alias-tooltip-bg': { light: '#212723', dark: '#2e3430' },
    '--dsw-alias-tooltip-label': { light: '#f4f4ef', dark: '#eceee8' },
    '--dsw-alias-hovercard-bg': { light: '#212723', dark: '#282d2a' },
    '--dsw-alias-hovercard-label-primary': { light: '#f4f4ef', dark: '#eceee8' },
    '--dsw-alias-hovercard-label-secondary': { light: '#bcc4be', dark: '#b4bcb5' },
    '--dsw-alias-hovercard-label-tertiary': { light: '#959e97', dark: '#879189' },
    '--dsw-alias-switch-thumb': { light: '#ffffff', dark: '#eceee8' },

    // Component-specific surfaces.
    '--dsw-specific-sidebar-fill': { light: '#eaeae3', dark: '#1b1e1c' },
    '--dsw-specific-sidebar-nav-item-active': { light: '#dfdfd7', dark: '#2b302d' },
    '--dsw-specific-sidebar-nav-item-active-accent': { light: 'rgba(179, 66, 43, 0.11)', dark: 'rgba(224, 118, 90, 0.15)' },
    '--dsw-specific-sidebar-right-flash': { light: '#b3422b', dark: '#e0765a' },
    '--dsw-specific-input-major': { light: '#fcfcf9', dark: '#212522' },
    '--dsw-specific-login-input': { light: '#f4f4ef', dark: '#1c201e' },
    '--dsw-specific-bubble': { light: '#e6e6de', dark: '#262b28' },
    '--dsw-specific-bubble-highlight': { light: '#dcdcd2', dark: '#323834' },
    '--dsw-specific-selector': { light: '#edede6', dark: '#2a2f2c' },
    '--dsw-specific-tip': { light: '#ecece4', dark: '#262b28' },
    '--dsw-specific-guide-hero': { light: '#e4e4dc', dark: '#2c312e' },
    '--dsw-menu-surface-fill': { light: 'rgba(250, 250, 246, 0.86)', dark: 'rgba(31, 35, 32, 0.86)' },
    '--dsw-alias-menu-group-header-fill': { light: 'rgba(244, 244, 239, 0.94)', dark: 'rgba(31, 35, 32, 0.94)' },
    '--dsw-specific-menu': { light: 'rgba(250, 250, 246, 0.86)', dark: 'rgba(31, 35, 32, 0.86)' },
    '--dsw-linear-gradient-think': {
      light: 'linear-gradient(180deg, #f2f2ed 20%, rgba(242, 242, 237, 0) 100%)',
      dark: 'linear-gradient(180deg, #161817 20%, rgba(22, 24, 23, 0) 100%)',
    },
    '--dsw-linear-think-select': {
      light: 'linear-gradient(180deg, #eaeae3 20%, rgba(234, 234, 227, 0) 100%)',
      dark: 'linear-gradient(180deg, #1f2320 20%, rgba(31, 35, 32, 0) 100%)',
    },
    '--dsw-alias-illustration-background': { light: '#efefea', dark: '#222623' },
    '--dsw-alias-illustration-surface': { light: '#e4e4dc', dark: '#2d332f' },
    '--dsw-alias-illustration-backing': { light: '#c7cbc3', dark: '#3e4540' },
    '--dsw-alias-illustration-detail': { light: '#c7cbc3', dark: '#545d56' },
  }), 'ui-brand-inkstone: palette')
  ctx.slots.inject('sidebar.brand.mark', () =>
    ctx.slots.inject('sidebar.brand.name', function* () {
      yield ctx.slots.register({ name: 'sidebar.brand.mark' }, InkstoneMark)
      yield ctx.slots.register({ name: 'sidebar.brand.name', locale: 'common' }, InkstoneName)
    }))
  ctx.slots.inject('conversation.hero.brand.mark', () => ctx.slots.register({ name: 'conversation.hero.brand.mark' }, WelcomeArtwork))
}
