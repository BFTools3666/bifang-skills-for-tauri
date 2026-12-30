import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { FIXED_METADATA_LOCALE_RUNTIME_FIXTURE_SOURCE as fixture } from './gui-fixed-ipc-contract.fixture.mjs';
import { validateFixedIpcRuntimeContract } from './gui-fixed-ipc-runtime-contract.mjs';
import { verifyGuiLifecycleContract, withFixture } from './verify-gui-lifecycle-contract.fixture.mjs';

/** 通过真实固定 IPC 入口验证，不能只测一个未被调用的标题 helper。 */
function errorsFor(source) {
  const errors = [];
  validateFixedIpcRuntimeContract(source, errors);
  return errors;
}

test('tauri_metadata_title_accepts_complete_inline_and_positional_formats', () => {
  assert.deepEqual(errorsFor(fixture), []);
  assert.deepEqual(errorsFor(fixture.replace('format!("Sample Application v{version} Support:10000")', 'format!("{} v{} {}:{}", "Sample Application", version, "Support", "10000")')), []);
  const dynamic = fixture.replace('let version = env!', 'let application_name = app.package_info().name.as_str();\n    let version = env!')
    .replace('application_name: "Sample Application",', 'application_name,')
    .replace('Sample Application v{version} Support:10000', '{application_name} v{version} Support:10000');
  assert.deepEqual(errorsFor(dynamic), []);
  const raw = fixture.replace('format!("Sample Application v{version} Support:10000")', 'format!(r#"Sample Application v{version} Support:10000"#)')
    .replace('application_name: "Sample Application"', 'application_name: r#"Sample Application"#');
  assert.deepEqual(errorsFor(raw), []);
  const customContact = fixture.replace('contact_channel: "Support"', 'contact_channel: "Desk"')
    .replace('contact_value: "10000"', 'contact_value: "Help"')
    .replace('Support:10000', 'Desk:Help');
  assert.deepEqual(errorsFor(customContact), []);
  const neutral = fixture.replace('contact_channel: "Support"', 'contact_channel: ""')
    .replace('contact_value: "10000"', 'contact_value: ""')
    .replace(' Support:10000', '');
  assert.deepEqual(errorsFor(neutral), []);
});

test('tauri_metadata_title_rejects_missing_fields_wrong_order_and_stale_values', () => {
  for (const title of ['v{version} Support:10000', 'Sample Application Support:10000', 'Sample Application v{version}', 'Support:10000 v{version} Sample Application', 'Sample Application v{version} Support:00000', 'Other Application v{version} Support:10000', 'Sample Application vv{version} Support:10000']) {
    const source = fixture.replace('Sample Application v{version} Support:10000', title) + '\n// title: format!("Sample Application v{version} Support:10000")\n';
    assert.match(errorsFor(source).join('\n'), /Tauri Title 须使用应用名称、版本和已配置的联系人/, title);
  }
});

test('tauri_metadata_title_rejects_wrong_positional_order_and_contact_fields', () => {
  for (const source of [
    fixture.replace('format!("Sample Application v{version} Support:10000")', 'format!("{} v{} Support:10000", version, "Sample Application")'),
    fixture.replace('contact_value: "10000"', 'contact_value: "00000"'),
    fixture.replace('contact_channel: "Support"', 'contact_channel: "Email"'),
  ]) assert.match(errorsFor(source).join('\n'), /Tauri Title 须使用应用名称、版本和已配置的联系人/);
});

/** 实际初始化结构门禁必须消费标题校验结果，不能只保留一个孤立 helper。 */
test('tauri_initialization_gate_rejects_an_incomplete_actual_metadata_title', () => {
  withFixture(({ root, guiRoot }) => {
    const file = path.join(guiRoot, 'src-tauri/src/lifecycle.rs');
    const source = fs.readFileSync(file, 'utf8');
    const changed = source.replace('Sample Application v{version} Support:10000', 'v{version}');
    assert.notEqual(source, changed);
    fs.writeFileSync(file, changed);
    assert.match(verifyGuiLifecycleContract(root, 'sample_gui').join('\n'), /Tauri Title 须使用应用名称、版本和已配置的联系人/);
  });
});
