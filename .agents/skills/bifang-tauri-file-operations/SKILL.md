---
name: bifang-tauri-file-operations
description: 按共用 Rust 文件合同为 Tauri 映射真实文件操作及失败。
---

# Tauri 文件接线

把用户实际选中的路径与允许的文件范围一起交给 Rust 命令。提交前重新校验归属，沿用[文件提交与恢复](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-file-operations/references/file-recovery.md)。跨窗口验证并发保存与关闭后重开，按实际写入结果更新界面。

使用 [Rust 文件操作](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-file-operations/SKILL.md) 实施路径、覆盖、失败恢复和数据保留。通过已经登记的窄 Tauri command 转换结果和稳定错误，按现有 capability 核对允许范围。 验证实际宿主调用和隔离目录中的数据保留。
