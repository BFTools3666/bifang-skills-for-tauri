# 前端依赖兼容边界

## 前端范围必须覆盖真实 peer 合同

- TypeScript 6.0.3 与 typescript-eslint 8.74.0 可配合；后者的官方 [peer metadata](https://registry.npmjs.org/typescript-eslint/8.74.0) 限制为 `>=4.8.4 <6.1.0`。因此声明 `>=6.0.3 <6.1.0`，不能写成允许 6.1 及以上的 `^6.0.3`。初始化前端合同必须检查实际 `package.json`，不能只检查文档中的候选数字。
- `Vitest 4.1.12`、`@testing-library/jest-dom 7.0.1`、`jsdom 29.1.1` 保持当前连续 `Node >=24.0.0` 合同：Vitest 5.1.2 和 jsdom 31.0.1 的 engine 排除了 Node 25，后者也排除 24.0–24.14；`@testing-library/jest-dom 8.0.0` 将 `peerDependencies.vitest` 收紧为 `>=5 <6`，与保留的 Vitest 4.1.12 不兼容。若项目继续承诺全部更高正式版本，不能采用这些不连续的 engine 或不匹配的 peer。
- 在 Node.js 25/26 运行 Vitest 4 + jsdom 29 时，Node 内置实验性 WebStorage getter 在未提供 `--localstorage-file` 时会遮蔽 jsdom 的 `window.localStorage`（报 `localStorage is not available`）；下游测试脚本或环境可通过 `NODE_OPTIONS="--no-experimental-webstorage"` 并设置 jsdom `url`（如 `http://localhost/`）避免干扰，而不必因此放弃连续 `Node >=24.0.0` 兼容线。
- `i18next 27.2.10` 与 `react-i18next 18.0.3` 已成套要求 `engines.node >=22` 与 `i18next >=27.0.1`，与当前 `Node >=24.0.0` 和 React 19 基线兼容，必须在清单中成套声明，不能混用 `i18next 26` 与 `react-i18next 18`。
- `@types/node` 使用与最低运行时一致的 24 线（`^24.19.4`）；类型包可安装不等于较低 Node 已实现对应 API。Jotai 3（`^3.0.2`）使用公共 atom/store/Provider，不生成已移除的 atomFamily、loadable 或 setSelf 调用。具体范围及来源仍取 [候选登记](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/frontend-registry-candidates.json) 与 [前端基线](https://github.com/BFTools3666/bifang-skills-for-tauri/blob/main/.agents/skills/desktop-add-gui-adapter/references/react-frontend-baseline.md)；Tauri 项目再按其 GUI Skill 读取前端专项基线。
- 前端最低直接版本测试只证明下界；Rust 复用满足兼容下限的已安装 stable 正常解析和测试，不下载 nightly 或历史工具链。还需使用最终交付范围正常解析，检查 peer，并运行受影响的非空测试；没有锁文件的新项目尤其不能把旧锁中的偶然组合当作范围保证。

