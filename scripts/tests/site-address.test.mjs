import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/browser/siteAddress.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module:ts.ModuleKind.ESNext, target:ts.ScriptTarget.ES2022 } }).outputText;
const { resolveAddress, websiteURL } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

test('the address bar preserves URL components, IDNs and local development ports', () => {
  assert.equal(resolveAddress(' example.com/a?x=1#part '), 'https://example.com/a?x=1#part');
  assert.equal(resolveAddress('http://example.org:8080/'), 'http://example.org:8080/');
  assert.equal(resolveAddress('例子.测试'), 'https://xn--fsqu00a.xn--0zwm56d/');
  assert.equal(resolveAddress('127.0.0.1:4321/docs'), 'http://127.0.0.1:4321/docs');
  assert.equal(resolveAddress('localhost:1420'), 'http://localhost:1420/');
  assert.equal(resolveAddress('[::1]:1420'), 'http://[::1]:1420/');
});

test('only address bar text triggers a search, preserving spaces and special characters', () => {
  for (const input of ['周末去哪里', 'example.com 使用说明', 'C++ & C#']) {
    const result = new URL(resolveAddress(input));
    assert.equal(result.hostname, 'www.bing.com');
    assert.equal(result.searchParams.get('q'), input);
    assert.equal(websiteURL(input), null);
  }
});

test('empty, app-internal and executable addresses do not navigate or search', () => {
  for (const input of ['  ', 'javascript:alert(1)', 'file:///tmp/example', 'tauri://localhost', 'data:text/html,hello', 'https://', 'https://name:pass@example.com/']) {
    assert.equal(resolveAddress(input), null);
    assert.equal(websiteURL(input), null);
  }
});
