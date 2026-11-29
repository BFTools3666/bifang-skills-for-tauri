---
name: bifang-tauri-dependency-review
description: 核对 Tauri 项目新增或调整依赖时的宿主候选与兼容范围。
---

# Tauri 依赖准入

按 [Cargo 依赖与锁策略](../../../../bifang-skills-for-rust/.agents/skills/bifang-rust-dependency-review/SKILL.md) 核对新增、替换或提高下界的直接依赖。

[Tauri 候选记录](references/registry-candidates.json) 保存宿主依赖。通用 Cargo 候选采用 `rust.dependency-review` 的共用记录。结合当前清单、宿主和目标复核实际变更，并查阅 [GUI 前端候选](../desktop-add-gui-adapter/references/frontend-registry-candidates.json) 的兼容范围。
