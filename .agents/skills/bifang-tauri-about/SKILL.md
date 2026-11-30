---
name: bifang-tauri-about
description: 为已选 Tauri GUI 接入关于页、双语版本信息和随包离线更新日志。
---

# Tauri 关于页

在 `about_page` 为 `enabled` 时执行 [关于页合同](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-prepare-gui-support-surfaces/references/about-and-sponsor-pages.md)。复用 [React、Rust、打包资源样板](https://github.com/BFTools3666/bifang-skills-for-tauri/tree/main/.agents/skills/desktop-prepare-gui-support-surfaces/assets/brand-support)。关于页默认直接使用 `ui.brand-support` 内置毕方预设（无需询问）并读取项目身份、版本和语言，窄 Tauri 命令读取校验过的随包日志。验证两语种、缺文件错误、重试、窄窗口和包内实际资源；关闭时移除覆写、依赖、资源与路由。
