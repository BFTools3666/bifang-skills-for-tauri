# 前端依赖兼容边界

## 前端范围必须覆盖真实 peer 合同

- TypeScript 6.0.3 与 typescript-eslint 8.74.0 可配合；后者的官方 [peer metadata](https://registry.npmjs.org/typescript-eslint/8.74.0) 限制为 `>=4.8.4 <6.1.0`。因此声明 `>=6.0.3 <6.1.0`，不能写成允许 6.1 及以上的 `^6.0.3`。初始化前端合同必须检查实际 `package.json`，不能只检查文档中的候选数字。
- `engines.node` 为 `^24.22.3 || >=26.0.0`（对齐 Node.js 24 LTS 最新稳定版 `24.22.3` 并允许 `>=26.0.0`，与 Harness Workspace、NSH、React Web、Plasmo 种子一致）。`Vitest 5.1.2`（engine `^22.12.0 || ^24.0.0 || >=26.0.0`）、`jsdom 31.0.1`（engine `^22.22.2 || ^24.15.0 || >=26.0.0`）与 `@testing-library/jest-dom 8.0.0`（`peerDependencies.vitest >=5 <6`）完整覆盖该范围，必须成套升级；任何一项回退都会破坏 peer 或 engine 合同。再次放宽 `engines.node` 前，先确认三者的 engine 仍覆盖新范围。
- `i18next 27.2.11` 与 `react-i18next 18.0.3` 已成套要求 `engines.node >=22` 与 `i18next >=27.0.1`，与当前 `engines.node` 和 React 19 基线兼容，必须在清单中成套声明，不能混用 `i18next 26` 与 `react-i18next 18`。
- `@types/node` 使用与最低运行时一致的 24 线（`^24.19.4`）；类型包可安装不等于较低 Node 已实现对应 API。Jotai 3（`^3.1.0`）使用公共 atom/store/Provider，不生成已移除的 atomFamily、loadable 或 setSelf 调用。具体范围及来源见[共用 React 候选](https://github.com/BFTools3666/bifang-skills-for-react/blob/main/.agents/skills/bifang-react-foundation/references/registry-candidates.json)、[Tauri 候选](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/frontend-registry-candidates.json) 与 [前端基线](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/react-frontend-baseline.md)；Tauri 项目再按其 GUI Skill 读取前端专项基线。
- 前端最低直接版本测试只证明下界；Rust 复用满足兼容下限的已安装 stable 正常解析和测试，不下载 nightly 或历史工具链。还需使用最终交付范围正常解析，检查 peer，并运行受影响的非空测试；没有锁文件的新项目尤其不能把旧锁中的偶然组合当作范围保证。

