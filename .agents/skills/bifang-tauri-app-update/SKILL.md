---
name: bifang-tauri-app-update
description: 根据已发布 Tauri 宿主的端点、插件与权限配置，实施并验收整包下载或自动更新。
---

# Tauri 应用更新与整包

从 [Harness 应用更新与整包升级 SOP](https://github.com/BFTools3666/bifang-harness/blob/main/WORKFLOWS.md#应用更新与整包升级) 取得范围、授权、角色交接及证据要求。用已发布制品的 `tauri.conf` 基础与覆盖配置、原生 Builder、命令权限、Cargo 与前端锁核对已启用的 `tauri-plugin-updater` 版本、端点、匹配的平台与架构及宿主信任公钥。应用自己的 OTA 入口以实际实现为准，单独核对运行时、宿主版本、构建号和签名协议。 [Tauri Updater 文档](https://v2.tauri.app/plugin/updater/)

1. 独立整包走 `tauri.package`。它使用独立配置构建 DMG、NSIS 或 Linux 试装包，按项目选择应用和平台安装包的签名与公证。项目允许普通下载时，客户端仍可下载合格的未签名包，下载验证按项目的 HTTPS、大小与摘要合同执行，并记录签名状态。按已发布客户端确认打开下载链接或使用目标系统安装器的路径，在真实目标检查平台安装限制。
2. Tauri Updater 的更新制品和 `.sig` 由项目已声明的更新构建入口生成，按本次项目插件版本验证其公钥与实际制品匹配。若实际客户端启用了签名版本绑定，同时验证清单版本与签名版本。这里的 `.sig` 是 Updater 自身密钥的签名，与 Windows Authenticode、macOS 签名和公证无关。应用内 Updater 必须有 `.sig` 且验签继续生效；原生安装包签名默认可以缺省，按项目和分发平台的要求决定。无 Updater 签名材料时使用独立安装包路径和受信任的下载元数据，向旧用户说明获取与运行独立安装包的流程。项目或分发平台要求的原生签名、公证仍按所选路径验证。 [Tauri Updater 验签与配置](https://v2.tauri.app/plugin/updater/#signing-updates)
3. 使用已发布客户端真实请求验证端点格式。插件的动态端点按已发布版本合同返回有效的更新 JSON 或 `204 No Content`，客户端应区分可用更新、无更新、网络/配置错误和验签失败。不能理解整包能力的旧端所用响应要排除对应安装包和强更门槛，保留项目已有的兼容 OTA。分别用匹配和不匹配的项目制品检查下载、验签、安装与重启后的版本，保留每一步的观察证据。

将在线更新插件、端点和最小权限接入项目已确认的入口。Tauri 适配器模板提供独立安装包和离线更新日志，通过本 Skill 接入项目所选的联机更新方式。
