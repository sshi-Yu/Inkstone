---
description: "Web 和 Desktop 客户端的 Ink 侧栏标识、欢迎插画和工作台配色。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-brand-inkstone

[English](README.md) | 中文

## 概述

本插件为 Web 和 Desktop 客户端提供 Ink 砚山标识、山水插画和工作台配色。独立空白对话页根据主题显示日景或月夜。点击插画会短暂显示涟漪，启用减少动态效果时不显示。此交互不改变工作区选择、草稿或模型请求。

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

[Web 应用组合](../../bundle/web-app/README.zh.md)启用 `ui-brand-inkstone`，停用 `ui-brand-official`。同一时间只启用一个品牌。`DSH_CLIENT_TITLE` 默认为 `Ink`，中文界面显示“墨”，其他语言显示 Ink。侧栏和页面标题原样显示其他自定义构建名称。

全屏预览时，底部居中的胶囊显示助手最近输出正文的前段内容。胶囊可沿底部拖动，并与展开面板保持居中同步；点击即可展开当前对话并聚焦原输入框。点击面板外部可收起对话，拖动标题栏可沿底部移动面板，双击标题栏可恢复面板的默认位置和尺寸。浏览器在 `ink.preview.chat.v1` 中记录显示状态和布局。退出全屏后，原输入框和草稿回到主栏。

桌面端按 Ctrl+J 切换悬浮对话，支持此快捷键的浏览器中按 Ctrl+Alt+J（macOS 使用 Command 代替 Ctrl）。对话空闲且内部控件未处理 Escape 时，按 Escape 可收起对话。任务运行时保留原有的停止快捷键。

-----

<a id="understand-the-implementation"></a>
## 理解实现

Web 入口在插件激活前引入 [boot.css](src/boot.css)。加载插件和读取桌面设置时，砚山标识、山水和小舟共用本地素材地址、尺寸和停靠点，无需从 Host 请求插画。

<details>
<summary>实现细节——点击展开</summary>

[主题变量](src/client/tokens.ts)集中定义亮暗配色、过渡时长、缓动曲线和按压反馈。外观选择器同时展示江面日景与月夜，不受当前配色影响。组件保留各自的回退样式和减少动态效果的规则。

修改砚山标识后，在仓库根目录运行 `pnpm --filter @deepseek-ai/dsh-web-frontend run render:app-icons`。浏览器标签使用跟随系统配色的简化标识，已安装的 Web 应用使用纸色底板上的完整标识。[Windows 图标生成器](../../../apps/desktop/README.zh.md)使用相同的矢量图和渐变。

[注册入口](src/client/index.ts)覆盖主题配色，并填充 `sidebar.brand.mark`、`sidebar.brand.name` 和 `conversation.hero.brand.mark`。卸载插件会撤销配色覆盖和注册项。[图形组件](src/client/Brand.tsx)在尺寸小于 40 像素时使用简化标识，较大尺寸使用完整标识。深色模式下 SVG 使用 `#night` 配色。启动时若图片首次加载失败，每个已挂载的图片组件会重试一次。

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
