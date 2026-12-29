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
  assert.equal(resolveAddress('192.168.0.25'), 'https://192.168.0.25/');
  assert.equal(resolveAddress('192.168.0.25:8443/v1.2.3'), 'https://192.168.0.25:8443/v1.2.3');
  assert.equal(resolveAddress('localhost:1420'), 'http://localhost:1420/');
  assert.equal(resolveAddress('[::1]:1420'), 'http://[::1]:1420/');
  assert.equal(resolveAddress('[2001:db8::1]/'), 'https://[2001:db8::1]/');
  assert.equal(resolveAddress('v1.2.3.example.org'), 'https://v1.2.3.example.org/');
  assert.equal(resolveAddress('www.2-test.org'), 'https://www.2-test.org/');
});

test('only address bar text triggers a search, preserving spaces and special characters', () => {
  for (const input of ['周末去哪里', 'example.com 使用说明', 'C++ & C#']) {
    const result = new URL(resolveAddress(input));
    assert.equal(result.hostname, 'www.bing.com');
    assert.equal(result.searchParams.get('q'), input);
    assert.equal(websiteURL(input), null);
  }
});

test('search operators, decimals and version numbers stay search terms', () => {
  for (const input of [
    'site:bilibili.com 广告', 'filetype:pdf 设计系统', 'SITE:example.com', 'intitle:设计',
    'GPT-5.2', 'v1.2.3', '1.5', '1.2.3', 'v1.2.3-beta.4',
  ]) {
    assert.equal(resolveAddress(input), 'https://www.bing.com/search?q=' + encodeURIComponent(input), input);
    assert.equal(websiteURL(input), null);
  }
});

test('empty, app-internal and executable addresses do not navigate or search', () => {
  for (const input of [
    '  ', 'javascript:alert(1)', 'javascript:alert(1) 设计', 'file:///tmp/example', 'tauri://localhost',
    'data:text/html,hello', 'https://', 'https://name:pass@example.com/', 'name:pass@example.com',
    'site:pass@example.com', 'site://example.com', 'filetype://localhost',
  ]) {
    assert.equal(resolveAddress(input), null, input);
    assert.equal(websiteURL(input), null);
  }
});
