---
name: desktop-build-tauri-local-install
description: 为 Tauri GUI 在对应宿主生成和复核 macOS DMG、Windows NSIS 或 Linux deb/AppImage 安装包。
---

# Tauri 本机安装包

用 [打包指引表单](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-build-tauri-local-install/references/package-form.json) 核对项目已启用的目标、原生宿主、架构、签名设置与随包资源；接入后端时，各阶段服务地址按 [表单 Skill](https://github.com/BFTools3666/bifang-harness/blob/main/.agents/skills/bifang-workflow-forms/SKILL.md) 的 Workspace 共用规则确定，并核对 `backend.config.json` 与 `tauri.conf.json` CSP 一致。采用项目的前端锁文件与 Cargo 锁策略，先完成相关测试。

已接入后端的项目在 test 打包时叠加 `src-tauri/tauri.test.conf.json`，其中的 CSP 允许 test 地址。需要同步成员配置时，在工作分支用 Harness 的 `backend --stage test --url <地址> --apply` 生成变更，经 PR 合入后发布。

用户要求打包时，检出已发布标签，运行 `build --root <Workspace> --project <ID> --tag <标签> --stage <阶段> --capability tauri.package --target <目标>` 预览，再附加 `--apply <摘要>`。Harness 执行测试和构建，从本次 Tauri CLI 完成报告中提取安装包，并在门禁通过后交回归档位置和制品清单。共享 Cargo target 保存工具链原始输出。

独立安装包入口最后叠加安装包用途配置，关闭本次 `createUpdaterArtifacts`，沿用项目的原生安装包签名、公证与资源设置。需要 Tauri Updater 的制品和 `.sig` 时，加载 `tauri.app-update`，用当前项目的在线更新构建入口。

打包以 Tauri 实际 Rust 清单和 `src-tauri` 执行目录核对宿主全局 Cargo 配置，完整沿用宿主提供的配置选项（含 `target-dir`、`build-dir`、`rustc-wrapper`、`sccache`、`profile` 等）。Harness 将已核对的 Cargo 与 Rustup 环境传给 Tauri CLI；若隔离源码或制品暂存目录，Cargo 仍严格使用宿主全局输出位置，禁止任何脚本私自修改 Rust 构建目录。

- macOS 和 Windows 在对应原生宿主生成 DMG 或 NSIS。Harness 收集时把安装包统一命名为 `{应用英文名}_v{版本}_{arch} for {操作系统}.{dmg|exe}`，不得在 Tauri 配置或脚本中另行改名或绕过，见 [构建产物的位置](https://github.com/BFTools3666/bifang-harness/blob/main/README.md#构建产物的位置)。适配器选择实际 GUI 成员及其 `tauri.release.conf.json`。按项目要求及 [宿主签名与制品基线](../desktop-add-gui-adapter/references/gui-baseline.md#最低证据) 复核 DMG 布局、应用或安装器签名以及安装启动结果。
- Linux 在 x64 或 ARM64 GNU 原生宿主生成未签名 deb 和 AppImage，归档用途为 `local-install-test`。Harness 要求完成报告中同时出现这两种格式，并检查 deb 版本、架构和安装标识。项目若需要修正非法 Debian 包名，在根 Cargo 清单的 `[workspace.metadata.bifang-harness]` 中设置已确认的 `debian-package-name`。完成校正时，Harness 将 deb 及其对应的 `.sha256`、`.inspection.json` 一起归档。工具的输入、原始制品和规范化证据见 [Linux 试包指南](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-build-tauri-local-install/references/tauri-linux.md)。
