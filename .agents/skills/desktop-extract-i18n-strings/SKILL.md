---
name: desktop-extract-i18n-strings
description: 按共用 React i18n 标准和 Tauri 原生资源接线，迁移 Tauri 的界面、托盘及通知文案。
---

# Tauri 文案国际化

在 `<project-id>_gui` 的前端 `src/` 按 [共用 React 文案标准](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/web-extract-i18n-strings/SKILL.md) 操作。沿用 [Tauri 前端接线](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/react-frontend-baseline.md) 的语言探测、英文回退与偏好保存。旧 GUI 缺省框架仍按 Tauri 处理。

- 托盘、窗口标题和系统通知的用户文案在 Rust GUI 适配器中用 `rust_i18n::t!()`。复用现有 locale 与语言切换通知链路。Core 内的用户可见字符串交给项目的 Core 边界审查评估归属。
- 已触及的前端源码超过 1000 行，或翻译资源等其他人工维护文本超过 2000 行时，按职责拆分。发布且启用 `reviewSelection` 时按项目门禁复核其软阈值。
- 分别核对 React 渲染与受影响的原生 Rust 文案。启用托盘时核对切换语言后的菜单刷新。交回对应翻译 key、资源位置及默认语言行为证据。
