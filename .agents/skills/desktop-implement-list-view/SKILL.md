---
name: desktop-implement-list-view
description: 为使用 React 和 Mantine 的 Tauri 桌面应用创建、修改或审查列表页、数据表格、后台列表和搜索结果页，包含桌面数据接线、路由恢复、分页及组件测试。
---

# Tauri Mantine 列表页

## 何时使用

- 创建、修改、重构或审查 Tauri WebView 内的 React、TypeScript、Mantine 列表页、表格、后台列表或搜索结果页时使用。
- 即使用户未写“表格”，只要页面实质用于检索、浏览或管理重复记录，也必须使用。
- 结合 `ui.foundation` 的数据网格规范、[Tauri 框架标准](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/tauri-gui.md) 与 [桌面列表设计标准](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-implement-list-view/references/list-design.md)。

## 开始前必须确定

1. 稳定 `listId`、显式 `businessIdType`（`string | number`）单一规范业务 id 类型、总数契约、默认确定性排序、允许的排序字段，以及同值记录的稳定业务 id tie-breaker。
2. 哪些已应用筛选可进入 URL/sessionStorage；原始 URL key 所有权、类型化路由 adapter、非列表 query 参数保留方式和首次 canonical replace 时机。
3. 选择范围是 none/current-page/cross-page，数量是 single/multiple。若启用，确认批量动作、清空入口，以及负责重验 id、权限和当前状态的数据拥有方。
4. 哪一列是唯一 `primary`，哪些是关键 `status`/`actions`；必显、默认顺序、窄屏降级、偏好 scope、schema 迁移和旧 key 清理是什么。
5. 确认列表数据来源。桌面本地数据沿用已登记的类型化 Tauri IPC 和共享核心；已有远端数据沿用项目 HTTP 接口。由数据拥有方执行排序和分页。

响应式隐藏任何次要列时，必须提供 `renderRowDetails` 与本地化 `viewRowDetails`；中性资产在主列提供可键盘打开的完整行详情，未提供时拒绝隐藏配置。选择禁用的查询确认状态使用 `selectionPending` 就近说明原因。

答案会改变产品边界且无法从规格、类型或接口确认时停止询问；普通实现细节按本标准推进。

## 不可省略的行为契约

### 表格、行与窄屏

- 只用 `<Table layout="fixed" stickyHeader stickyHeaderOffset={GLOBAL_OFFSET}>` 与命名的普通 region，容器和网格均无横向滚动；offset 来自共享布局常量，禁止手写 sticky。`Table.Thead` 使用稳定 CSS Module 类，其 `th` 必须以 `background-color: var(--app-surface)` 提供不透明语义背景，禁止透明或单一色彩模式固定色，避免滚动数据透出。region 可聚焦、有本地化名称和可见焦点；单元格允许收缩换行，省略值用 `ListTextCell` 提供键盘可达的完整值。列用可选 `widthWeight` 分配相对宽度，`numeric` 列使用等宽数字。
- 数据行通过 `data-row-tone` 消费中央 `--app-table-row` / `--app-table-row-alternate`；hover/focus 使用 `--app-table-row-hover` 与可见焦点，selected 与 forced-colors 保留独立语义。
- 唯一 `primary` 列以 `th scope="row"` 渲染，并由业务提供非空行名称。`primary`、声明存在的 `status`/`actions` 必须显式设置 `required: true`，且它们和所有 required 列都不得设置 `hideBelow`；次要列才可隐藏。
- placeholder 旧行是只读展示：整行 inert、选择和行内副作用禁用，`renderCell` 必须尊重 `interactive=false`。

### 排序、分页与路由

- 排序严格 `asc → desc → none`；字段是非空联合类型白名单。当前列同时有可见 Tabler 图标与准确 `aria-sort`，图标 `aria-hidden`；窄屏仍显示当前排序摘要和清除入口。
- 数据拥有方提供确定的默认排序。所有可排序字段在同值时追加稳定业务 id tie-breaker。排序、搜索、筛选或 pageSize 变化原子重置 page=1。
- 只支持 offset 分页；pageSize 固定 `[10, 20, 50, 100]`、兜底 20。Mantine Pagination 的 `total` 是总页数，使用 responsive layout、本地化 landmark/首末前后/页码名称，并显示当前范围与总数。
- 原始 URL 含任一 owned key 时只采用合法 URL 值并以默认值补齐；完全无 owned key 时才读 listId 隔离的 sessionStorage。canonicalization 和自动纠正只 `replace` 一次、保留无关 query 参数并在首次请求前完成。
- page、total、schemaVersion 与响应计数必须是安全整数。成功响应验证行数/总数/页码一致性；越界页只在成功、非 placeholder、非 fetching 时 replace 到末页，零结果回 page=1。

### 查询、四态与选择

- 业务行、总数和请求结果只由 TanStack Query v5 缓存；query key 包含 listId、非 PII scope、规范化筛选、sort、pageSize、page。只在纯页码变化的 pending 阶段显示旧页 placeholder；换页失败显示该页错误，不伪装成旧页结果。同 key 后台刷新失败保留当前数据。新鲜期由 `staleTimeMs` 明确提供，挂载只刷新过期数据，消费取消信号；无变化查询不导航，重试 pending 防重，终态错误不自动重试。
- 首次 loading 为恰好 pageSize 行 Skeleton；空态区分“当前筛选无结果”和“全局无数据”；错误由业务分型并只为可重试错误显示 retry；正常态显示条件摘要、结果范围、后台进度和 live feedback。刷新反馈放在表格之后的稳定槽位，避免表格起点跳动。
- 单选使用同组 Radio，不提供全选；多选页头只操作本页并显示半选。当前数量和范围都可见；跨页父级处理条件策略并确认 `queryFingerprint` 前禁用失效集合动作。
- current-page 选择在查询组合变化时清空，并在同 key 成功刷新后裁剪已消失 id；cross-page 只保存 id 并执行声明的失效策略。启用选择必须同时提供摘要、清空与可访问批量动作。

### 列偏好

- 列 id 唯一；每个排序字段只属于一列。偏好 key 固定为 app namespace + listId + 非 PII scope，schemaVersion 只放 payload，避免每次升级遗留新 key。
- 加载时校验 payload、显式迁移兼容旧 schema、清理登记的旧 key、丢弃未知/重复列、追加新列、恢复必显列；损坏或无法迁移时重写默认。始终提供重置列。
- 拖拽只用项目内声明的 `@dnd-kit/core` 与 `@dnd-kit/sortable`；同时有 pointer/keyboard sensor、命名手柄、至少 24px 左移/右移按钮和成功位置播报。

## 实施步骤

1. 完整读取 [offset-list-pattern.md](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-implement-list-view/references/offset-list-pattern.md)、[mantine-api.md](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-implement-list-view/references/mantine-api.md)、[checklist.md](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-implement-list-view/references/checklist.md) 与通用 GUI 标准，只检查本次命中的项目事实。
2. 确认下游实际使用 React 19.2+、`@mantine/core >=9.8.2 <10`、`@tanstack/react-query >=5.108.4 <6`；若低于下界，先升级或实现并测试等价 fallback，不能直接复制不兼容 API。
3. 先确认应用根 Provider 使用共用 `appDesignTokens.ts` 提供表格语义 CSS Token；再按 [共用 React 列表页模板](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-list-page/SKILL.md)（`react.list-page`）复制并共同适配 `ListPage.template.tsx`、状态与列偏好纯函数、`listColumnLayout.ts`、`listPageTypes.ts`、`ListColumnSettings.tsx`、`ListDataTable.tsx`、`ListTextCell.tsx`、`listSelectionState.ts`、CSS module 及声明；契约测试作为下游测试起点，不当成产品测试替代品。
4. 先接类型化路由 adapter 和数据拥有方的稳定排序，再接 Query、四态、Table 和 Pagination，最后实现已选的行选择与列偏好。
5. 运行项目的 typecheck、相关单元和组件测试，以及 `react.list-page` 的 `ListPage.contracts.test.ts` 与 `listColumnLayout.test.ts`。若把契约测试纳入 `tsc`，在测试 tsconfig 启用 `allowImportingTsExtensions`。记录 Tauri WebView、数据源和 E2E 的实际验证范围。

## 交付判定

按 [checklist.md](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-implement-list-view/references/checklist.md) 逐项记录 `Required`、`Conditional` 或带理由的 `N/A`。任何 Required 或已触发 Conditional 项失败，都不能声称列表页通过；纯审查只报告证据，不修改实现。
