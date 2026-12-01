import fs from "node:fs";
import path from "node:path";

export const RELEASE_METADATA = "workspace.metadata.bifang-harness";

/**
 * 独立项目读取自己的 Cargo.toml；Monorepo Workspace 成员没有自己的 Cargo 工作区，
 * 依赖登记位于 Workspace 根清单，本项目元数据位于其 projects.<目录> 表。
 */
export function projectCargoManifest(root) {
  const own = path.join(root, "Cargo.toml");
  if (fs.lstatSync(own, { throwIfNoEntry: false })?.isFile()) return { file: own, section: RELEASE_METADATA };
  return { file: path.join(path.dirname(root), "Cargo.toml"), section: `${RELEASE_METADATA}.projects.${path.basename(root)}` };
}

export function parseReleaseMetadataArray(source, key, metadataSection = RELEASE_METADATA) {
  const lines = source.replace(/#[^\r\n]*/gu, "").split(/\r?\n/u);
  const sections = lines.flatMap((line, index) => line.trim() === `[${metadataSection}]` ? [index] : []);
  if (sections.length !== 1) throw new Error("Cargo 发布接口元数据缺失或重复");
  const start = sections[0];
  const endOffset = lines.slice(start + 1).findIndex((line) => /^\[/u.test(line.trim()));
  const section = lines.slice(start + 1, endOffset < 0 ? undefined : start + 1 + endOffset).join("\n");
  const matches = [...section.matchAll(new RegExp(`^[ \\t]*(?:${key}|"${key}"|'${key}')[ \\t]*=`, "gmu"))];
  if (matches.length !== 1) throw new Error(`Cargo ${key} 元数据缺失或重复`);
  const declaration = section.slice(matches[0].index + matches[0][0].length);
  const array = /^\s*\[([^\]]*)\][ \t]*$/mu.exec(declaration)?.[1];
  const values = array?.trim().replace(/,$/u, "").split(",")
    .map((item) => /^(["'])([a-z0-9_-]+)\1$/u.exec(item.trim())?.[2]);
  const allowed = key === "interfaces" ? ["cli", "mcp", "gui", "nsh"] : key === "nsh-targets" ? ["desktop", "mobile", "web", "tui"] : ["windows", "macos", "linux", "android", "ios", "web"];
  if (!values || new Set(values).size !== values.length || values.some((value) => !allowed.includes(value))) {
    throw new Error(`Cargo ${key} 元数据无效`);
  }
  return values;
}
