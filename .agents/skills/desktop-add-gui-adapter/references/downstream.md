---
name: desktop-add-gui-adapter
description: 维护当前 Tauri 项目的 Builder、前端、共享核心接线和运行时能力。
---

# Tauri 适配器

窗口隐藏、桥接竞态和多窗口刷新时查[窗口与 IPC 生命周期](window-tasks.md)。

读取当前项目的 Cargo workspace、实际 Tauri 应用及桌面 profile。原生插件在唯一 Builder 注册，IPC 走同一 invoke_handler，业务继续由共享核心负责。已启用的宿主能力在项目能力地图有对应入口。

界面遵循 [共用 React 标准](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-foundation/SKILL.md) 和 [Tauri 前端接线](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/react-frontend-baseline.md)。Rust 工作区遵循 [共用 Rust 标准](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-core/SKILL.md)。

修改 CSP、WebView 来源或 IPC 命令权限时，核对 [宿主基线](gui-baseline.md) 与 [WebView 和命令权限](linux-runtime.md#webview-与-command-权限) 的适用项。

固定基础包括系统语言、窗口尺寸和位置恢复、系统对话框及已选的桌面界面。按项目实际的前端脚本验证首页与设置；按所选能力检查启用和关闭时的依赖、配置和运行行为。需要验证实际应用时使用当前宿主新构建的程序。

使用项目能力地图中的 `ui.identity` 准备 Logo 和平台图标。在实际 Tauri 配置中复核 `bundle.icon`、页面的 Logo 路径和已启用托盘的图标引用。

项目启用列表能力时，从本地能力地图打开 `tauri.list-view`，使用随附的 Mantine 样板实施桌面列表与表格。

涉及联机应用更新、整包或更新插件时，从本地能力地图加载 `tauri.app-update`，按首发整包的安装态验证更新能力。
