---
description: "Web 和 Desktop 客户端的 Inkstone 侧栏标识、欢迎插画和工作台配色。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-brand-inkstone

[English](README.md) | 中文

## 概述

本插件为 Web 和 Desktop 客户端提供 Inkstone 侧栏标识，并在独立空白对话页显示山水插画。配色跟随当前浅色或深色主题。点击插画会短暂显示涟漪，启用减少动态效果时不显示。此交互不改变工作区选择、草稿或模型请求。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [进一步探索](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与延期工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

[Web 应用组合](../../bundle/web-app/README.zh.md)启用 `ui-brand-inkstone`，停用 `ui-brand-official`。同一时间只启用一个品牌。本地构建默认将 `DSH_CLIENT_TITLE` 设为 `Inkstone`；显式指定构建标题会同时改变侧栏名称和页面标题。

-----

<a id="understand-the-implementation"></a>
## 理解实现

桌面端加载设置时，通过主题变量 `--dsh-brand-mark` 显示山日标识，与侧栏共用本地 SVG 和深色版本。

<details>
<summary>实现细节——点击展开</summary>

[主题变量](src/client/tokens.ts)集中定义亮暗配色、过渡时长、缓动曲线和按压反馈。共享主题不安装 Inkstone 默认值。组件保留各自的选择器、回退样式和减少动态效果的规则。切换品牌不会替换工作台布局。

[注册入口](src/client/index.ts)覆盖主题配色，并填充 `sidebar.brand.mark`、`sidebar.brand.name` 和 `conversation.hero.brand.mark`。卸载插件会撤销配色覆盖和注册项。[图形组件](src/client/Brand.tsx)在收起的侧栏与嵌入对话中使用小标识，在独立首页显示山水插画。两份 SVG 在深色模式下均使用 `#night` 配色。启动时若图片首次加载失败，每个已挂载的图片组件会重试一次。

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [侧栏](../ui-sidebar/README.zh.md)负责导航控件和品牌插槽。
- [对话](../ui-conversation/README.zh.md)负责空白首页和输入框。
- [布局](../ui-layout/README.zh.md)负责三栏宽度。

-----

<a id="model-experience"></a>
## 模型体验

无，因为插件只负责客户端呈现。

#### KV Cache 影响

无；插件不组装或发送模型请求。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **桌面品牌**——原生窗口图标、安装包身份和应用数据目录由 Desktop 构建设置，不由本插件设置。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者的工作上下文——点击展开</summary>

无。

</details>
