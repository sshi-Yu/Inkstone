---
description: "Ink sidebar identity, welcome artwork and workbench colours for Web and Desktop."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-brand-inkstone

English | [中文](README.zh.md)

## Summary

This plugin supplies the Ink seal, river landscape and workbench colours for Web and Desktop. The standalone blank conversation shows the landscape in daylight or moonlight. Clicking it adds temporary ripples unless reduced motion is enabled. The interaction leaves workspace selection, drafts and model requests unchanged.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

The [Web app composition](../../bundle/web-app/README.md) enables `ui-brand-inkstone` and disables `ui-brand-official`. Enable only one brand at a time. The default `DSH_CLIENT_TITLE` is `Ink`. Chinese displays 墨 and other languages display Ink. The sidebar and document title preserve other build titles verbatim.

In a fullscreen preview, the bottom-centered capsule shows the beginning of the latest assistant text. Drag the capsule along the bottom edge to move both the capsule and the expanded panel together while keeping the capsule centered relative to the panel. Click it to focus the current conversation’s editor. Click outside the panel to minimize it, drag the title bar along the bottom edge, or double-click the title bar to reset the panel’s position and size. The browser stores the display mode and layout in `ink.preview.chat.v1`. Leaving fullscreen returns the same editor and draft to the main column.

Toggle the conversation with Ctrl+J on Desktop or Ctrl+Alt+J in supported browsers (Command instead of Ctrl on macOS). Escape minimizes an idle conversation when no inner control consumes the key. Running turns keep their stop shortcut.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

The Web entry imports [boot.css](src/boot.css) before plugin activation. The plugin and desktop settings loading screens use the same local seal, landscape and ferry URLs, dimensions and docking point. Neither screen needs to fetch artwork from the Host.

<details>
<summary>Implementation internals — click to expand</summary>

The [theme tokens](src/client/tokens.ts) set the light and dark palettes, transition durations, easing and press feedback. The Appearance selector previews the river in daylight and moonlight independently of the active palette. Components keep their own fallback styles and reduced-motion rules.

After editing the seals, run `pnpm --filter @deepseek-ai/dsh-web-frontend run render:app-icons` from the repository root. Browser tabs use the compact seal in the OS palette. Installed Web apps use the detailed seal on paper. The [Windows icon generator](../../../apps/desktop/README.md) uses the same vectors and gradient.

The [registration](src/client/index.ts) installs a theme override and fills `sidebar.brand.mark`, `sidebar.brand.name` and `conversation.hero.brand.mark`. Disposing the plugin removes its overrides and registrations. The [artwork components](src/client/Brand.tsx) use a simplified seal below 40 pixels and the detailed seal at larger sizes. The SVGs select their `#night` colours in dark mode. Each mounted image retries once if its first load fails during startup.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Sidebar](../ui-sidebar/README.md) owns the navigation controls and brand slots.
- [Conversation](../ui-conversation/README.md) owns the blank home and composer.
- [Layout](../ui-layout/README.md) sizes the three columns.

-----

<a id="model-experience"></a>
## Model Experience

None, as the plugin contributes client presentation only.

#### KV Cache effect

None; the plugin does not build or send model requests.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Desktop branding** — the Desktop build, not this plugin, sets the native window icon, installer identity and application data directory.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
