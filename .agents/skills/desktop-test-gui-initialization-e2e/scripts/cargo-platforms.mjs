export function parseReleaseMetadataArray(source, key) {
  const lines = source.replace(/#[^\r\n]*/gu, "").split(/\r?\n/u);
  const sections = lines.flatMap((line, index) => line.trim() === "[workspace.metadata.agent-first-harness]" ? [index] : []);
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
