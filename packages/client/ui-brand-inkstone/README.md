---
description: "Inkstone sidebar identity, welcome artwork and workbench colours for Web and Desktop."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-brand-inkstone

English | [中文](README.zh.md)

## Summary

This plugin gives the Web and Desktop clients an Inkstone sidebar mark and a mountain landscape on the standalone blank conversation. It follows the active light or dark theme. Clicking the landscape adds temporary ripples unless reduced motion is enabled. It does not change workspace selection, drafts or requests to the model.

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

The [Web app composition](../../bundle/web-app/README.md) enables `ui-brand-inkstone` and disables `ui-brand-official`. Enable only one brand at a time. Local builds use `Inkstone` as the default `DSH_CLIENT_TITLE`; an explicit build title changes both the sidebar name and the document title.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

The `--dsh-brand-mark` theme token supplies the compact mountain and sun to the desktop settings wait screen. It uses the same local SVG and dark variant as the sidebar.

<details>
<summary>Implementation internals — click to expand</summary>

The [theme tokens](src/client/tokens.ts) set the light and dark palettes, transition durations, easing and press feedback. The shared theme does not install Inkstone defaults. Components keep their own selectors, fallback styles and reduced-motion rules. Changing the brand does not replace the workspace layout.

The [registration](src/client/index.ts) installs a theme override and fills `sidebar.brand.mark`, `sidebar.brand.name` and `conversation.hero.brand.mark`. Disposing the plugin removes its overrides and registrations. The [artwork components](src/client/Brand.tsx) use the compact mark in the rail and embedded conversations. The standalone home uses the landscape. Both SVGs select their `#night` colours in dark mode. Each mounted image retries once if its first load fails during startup.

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
