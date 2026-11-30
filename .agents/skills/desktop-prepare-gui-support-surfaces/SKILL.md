---
name: desktop-prepare-gui-support-surfaces
description: 为 Tauri React 主壳层接入标题、侧栏、设置、主题和已选择的本地支持页，复用现有项目资料或随附模板。
---

# Tauri 界面与支持

阅读 [界面与数据来源](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-prepare-gui-support-surfaces/references/gui-support-surfaces.md)。核对目标项目现有的 `docs/GUI_APP_PROFILE.md`，标题和侧栏从实际品牌、运行时版本和所选模式取值。

1. 壳层与 React 样板位于 [实现资产](https://github.com/BFTools3666/bifang-skills-for-tauri/tree/main/.agents/skills/desktop-prepare-gui-support-surfaces/assets/brand-support)。从 `ui.brand-support` 获取对应的数据形状、双语文本和媒体清单，默认直接使用内置毕方预设，无需询问品牌资料来源；核对实际模板导入后再写入产品。
2. 主壳层提供设置、语言选择与三态主题。关于、赞助和宿主能力各按已选的 ID 与 profile 装配，沿用应用内稳定的路由与唯一主题、i18n 状态和菜单来源。关于、赞助用 [专项合同](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-prepare-gui-support-surfaces/references/about-and-sponsor-pages.md)，独立选项分别是 `tauri.about`、`tauri.sponsor`。
3. 验证标题跟随权威版本，中英、明暗和侧栏模式完整，窄屏及键盘操作可用。检查关闭的页面没有残留路由、媒体或指令。

向 Harness 交回实际路由、品牌资源来源、文案键、宿主挂载点、适用的出站约束和验证结果。
