export function parseReleaseMetadataArray(source, key) {
  const lines = source.split(/\r?\n/u);
  const sections = lines.flatMap((line, index) => line.trim() === "[workspace.metadata.agent-first-harness]" ? [index] : []);
  if (sections.length !== 1) throw new Error("Cargo 发布接口元数据缺失或重复");
  const start = sections[0];
  const endOffset = lines.slice(start + 1).findIndex((line) => /^\[/u.test(line.trim()));
  const section = lines.slice(start + 1, endOffset < 0 ? undefined : start + 1 + endOffset);
  const matches = section.map((line) => new RegExp(`^${key}\\s*=\\s*(\\[[^\\]]*\\])\\s*$`, "u").exec(line)).filter(Boolean);
  if (matches.length !== 1) throw new Error(`Cargo ${key} 元数据缺失或重复`);
  let values;
  try { values = JSON.parse(matches[0][1]); } catch { throw new Error(`Cargo ${key} 元数据无效`); }
  if (!Array.isArray(values) || values.length === 0 || values.some((value) => typeof value !== "string")) {
    throw new Error(`Cargo ${key} 元数据无效`);
  }
  const allowed = key === "interfaces" ? ["cli", "mcp", "gui", "nsh"] : key === "nsh-targets" ? ["desktop", "mobile", "web", "tui"] : ["windows", "macos", "linux", "android", "ios", "web"];
  if (new Set(values).size !== values.length || values.some((value) => !allowed.includes(value))) {
    throw new Error(`Cargo ${key} 元数据无效`);
  }
  return values;
}
