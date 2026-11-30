---
name: desktop-add-gui-adapter
description: 为 Windows、macOS 或 Linux 应用接入 Tauri 2 桌面宿主时使用。按能力计划连接共享 Rust Core、React WebView、IPC command、插件权限、窗口及验证。
---

# 接入 Tauri 2 桌面适配器

Harness 入口 `load --select tauri.adapter`。选中 Tauri 后用 `form add --select tauri.adapter` 查看目标平台、自动初始化选项和交给后续开发的桌面需求。

读取 [共用 React 标准](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-foundation/SKILL.md)、[Tauri 前端接线](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/react-frontend-baseline.md) 和 [宿主基线](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/gui-baseline.md)。界面按 [框架视觉标准](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/mantine-ui-guidelines.md) 实施。Linux 专属运行时问题再读 [Linux 宿主](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/linux-runtime.md)。已有应用沿用当前布局、核心 API、权威配置和已声明依赖。

1. 新项目先按 [Tauri Rust 工作区](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/bifang-tauri-rust-core/SKILL.md) 建立项目 core，确认应用身份、实际目标平台和 Tauri 2 GUI。应用 Logo 与图标从 Harness 的 `ui.identity` 取得，Tauri 负责资源落点与 bundle 引用。用 [Tauri 依赖准入](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/bifang-tauri-dependency-review/SKILL.md) 复核固定 React/Mantine/Tabler/Router/Query/Jotai/i18n 依赖、锁和工具链。
2. 用同一份完整能力计划生成九字段配置。在 `docs/GUI_APP_PROFILE.md` 核对并写入配置块，保留已确认的身份信息。快捷键新接入时可用输出的空动作合同，已有应用按其权威动作配置同步。

   ```text
   node <本-Skill-目录>/scripts/tauri_profile_from_plan.mjs --plan <能力计划.json> --sidebar-mode <compact|detailed>
   ```

3. 建立 Tauri 宿主边界，通过窄的有类型异步 command 调用共享 core。保留唯一 Tauri Builder 和合并的 `invoke_handler`。在所选功能的 Skill 中读取依赖、feature、权限、接线、启用回归及禁用缺席检查。
4. Builder 插件顺序为启用时的 single-instance、启用时的 deep-link、固定 os、固定 window-state、固定 dialog、启用时的 notification（紧接 opener）、autostart、global-shortcut。托盘通过 `.setup(...)` 和 `.on_window_event(...)` 接线。单实例回调专注恢复窗口，深链接输入由对应 Skill 严格处理。每项插件注册一次。
5. 读取 [Tauri 界面与支持](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-prepare-gui-support-surfaces/SKILL.md) 建立设置、语言、主题、侧栏及所选支持页。需要列表或数据表格时，选择 [`tauri.list-view`](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-implement-list-view/SKILL.md)。初始化需要 macOS DMG 时可使用 [中性背景](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/assets/macos-dmg-background.png)，按 [基线](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/gui-baseline.md) 设置尺寸和落点。
6. 按本次计划验证启用和关闭行为。完成静态结构检查后，再按 `tauri.verify` 和当前实际宿主验证范围交付。有打包需求时进入 `tauri.package`。

交回九字段配置来源、实际接线与回归结果。把包内协议关联、签名和实际安装结果归到对应验收证据。
