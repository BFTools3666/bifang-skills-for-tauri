# bifang-skills-for-tauri

Tauri 2 桌面适配器、宿主插件、React 壳层、支持页与本地包。用 [Harness 能力地图](https://github.com/BFTools3666/bifang-harness/blob/main/CAPABILITIES.md) 选择 `tauri.adapter` 或专项 ID，按 [适配器 Skill](.agents/skills/desktop-add-gui-adapter/SKILL.md) 将完整计划转成桌面 profile。宿主、前端及测试资源位于各自的 Skill 目录。

本包维护 [Tauri Rust 工作区](.agents/skills/bifang-tauri-rust-core/SKILL.md)、Cargo 依赖准入、文件与进程接线和核心边界审查。界面规范与品牌资料由 Harness 内置的 `ui.*` 提供。需要桌面列表或数据表格时，选择 [`tauri.list-view`](.agents/skills/desktop-implement-list-view/SKILL.md)，从本包取得 Mantine 样板和测试。`tauri.verify` 提供模板专项结构检查和本机运行流程。适配器随附 [Tauri 打包指南](.agents/skills/desktop-build-tauri-local-install/SKILL.md) 和 [目标指引表单](.agents/skills/desktop-build-tauri-local-install/references/package-form.json)。
