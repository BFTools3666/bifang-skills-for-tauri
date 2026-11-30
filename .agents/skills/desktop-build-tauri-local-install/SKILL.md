---
name: desktop-build-tauri-local-install
description: 为 Tauri GUI 在对应宿主生成和复核 macOS DMG、Windows NSIS 或 Linux deb/AppImage 安装包。
---

# Tauri 本机安装包

用 [打包指引表单](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-build-tauri-local-install/references/package-form.json) 核对项目已启用的目标、原生宿主、架构、签名设置与随包资源；接入后端时，各阶段服务地址按 [表单 Skill](https://github.com/BFTools3666/bifang-harness/blob/main/.agents/skills/bifang-workflow-forms/SKILL.md) 的 Workspace 共用规则确定，并核对 `backend.config.json` 与 `tauri.conf.json` CSP 一致。采用项目的前端锁文件与 Cargo 锁策略，先完成相关测试。

- macOS 和 Windows 的发布包使用 `tauri.package`。适配器从实际 GUI 成员调用项目的 Tauri CLI，使用 `tauri.release.conf.json` 及本轮目标对应的 DMG 或 NSIS 配置。按项目要求复核 DMG 布局、应用或安装器的签名及原生安装启动。
- 本地试装从 GUI 成员调用项目入口，例如 macOS 上的 `pnpm tauri build --bundles dmg` 或 Windows 上的 `pnpm tauri build --bundles nsis --no-sign`。Linux 原生宿主按 [Linux 试包](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-build-tauri-local-install/references/tauri-linux.md) 构建 deb/AppImage，并按需校正 Debian 包名。

Harness 的 `ship` 使用本次 Tauri CLI 报告的安装包路径，将设备级 Cargo target 目录中经过核对的 DMG 或 NSIS 文件传给已选的 E2E。手动打包时从本轮构建日志定位并核对制品、格式、版本和原生验证证据。
