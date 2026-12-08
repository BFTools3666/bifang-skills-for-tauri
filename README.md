# bifang-skills-for-tauri

应用更新和整包升级使用随适配器安装的 [`tauri.app-update`](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/bifang-tauri-app-update/SKILL.md)。

Tauri 2 桌面适配器、宿主插件、React 壳层、支持页与本地包。用 [Harness 能力地图](https://github.com/BFTools3666/bifang-harness/blob/main/CAPABILITIES.md) 选择 `tauri.adapter` 或专项 ID，按 [适配器 Skill](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/SKILL.md) 将完整计划转成桌面 profile。宿主、前端及测试资源位于各自的 Skill 目录。

适配器加载 [共用 Rust](https://github.com/BFTools3666/bifang-skills-for-rust) 和 [共用 React](https://github.com/BFTools3666/bifang-skills-for-react)，并提供 Tauri 的宿主接线、IPC、插件权限和前端兼容要求。界面规范与品牌资料由 Harness 内置 `ui.*` 提供。

需要桌面列表或数据表格时，选择 [`tauri.list-view`](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-implement-list-view/SKILL.md) 取得 Mantine 样板和测试。`tauri.verify` 提供模板专项结构检查和本机运行流程。适配器随附 [Tauri 打包指南](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-build-tauri-local-install/SKILL.md) 和 [目标指引表单](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-build-tauri-local-install/references/package-form.json)。

## 在 Harness 中使用

在 [bifang-harness](https://github.com/BFTools3666/bifang-harness) 检出目录执行。

```sh
node scripts/harness.mjs packs sync --pack tauri
# 使用返回的 cache 路径作为 --cache-dir（查看全量地图时运行 packs sync）
node scripts/harness.mjs discover --pack tauri --cache-dir "$pack_cache"
node scripts/harness.mjs load --select tauri.adapter --cache-dir "$pack_cache"
```
