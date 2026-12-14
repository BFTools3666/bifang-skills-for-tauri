import assert from 'node:assert/strict';
import test from 'node:test';
import { restoreLanguage } from '../.agents/skills/desktop-add-gui-adapter/assets/workspace/startup-language.ts';

test('restores the saved language and waits for the native title before rendering', async () => {
  const native = Promise.withResolvers();
  const calls = [];
  const ready = restoreLanguage('en', (command, args) => {
    calls.push([command, args]);
    return native.promise;
  });
  assert.deepEqual(calls, [['set_interface_language', { language: 'en' }]]);
  assert.equal(await Promise.race([ready, 'waiting']), 'waiting');
  native.resolve();
  assert.equal(await ready, 'en');
});

test('uses the native system locale without a valid preference and falls back to English', async () => {
  for (const [saved, system, expected] of [[null, 'zh', 'zh'], ['invalid', 'en', 'en'], [null, null, 'en']]) {
    const calls = [];
    const language = await restoreLanguage(saved, async (command, args) => {
      calls.push([command, args]);
      if (command === 'get_system_locale' && !system) throw new Error('locale unavailable');
      return system;
    });
    assert.equal(language, expected);
    assert.deepEqual(calls, [['get_system_locale', undefined], ['set_interface_language', { language: expected }]]);
  }
});
