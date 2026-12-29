import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/browser/siteAddress.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module:ts.ModuleKind.ESNext, target:ts.ScriptTarget.ES2022 } }).outputText;
const { localFileURL, resolveAddress, websiteURL } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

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

test('explicit local opens preserve literal filenames and existing file URL components', () => {
  for (const [input, expected] of [
    ['/Users/demo/Desktop/a #1?.html', 'file:///Users/demo/Desktop/a%20%231%3F.html'],
    ['~/Downloads/雪山 100%.png', 'file:///~/Downloads/%E9%9B%AA%E5%B1%B1%20100%25.png'],
    ['/tmp/a%20b.pdf', 'file:///tmp/a%2520b.pdf'],
    ['file:///tmp/a%20b.pdf#page=3', 'file:///tmp/a%20b.pdf#page=3'],
    [' FILE://localhost/tmp/a b.html?x=1#part ', 'file:///tmp/a%20b.html?x=1#part'],
  ]) {
    assert.equal(localFileURL(input), expected, input);
    assert.equal(resolveAddress(input), expected, input);
    assert.equal(localFileURL(expected), expected);
    assert.equal(websiteURL(input), null);
  }
  assert.equal(localFileURL('https://example.org/a.pdf'), null);
});

test('invalid or unsupported file paths never reach web navigation or search', () => {
  for (const input of [
    'file://server/share/a.html', 'file://user@localhost/a.pdf', 'file:relative.html',
    'file:////server/share', 'file:///tmp/invalid%zz', 'file:///tmp/a%2fb', 'file:///tmp/a%00b',
    '//server/share', '\\\\server\\share', './notes.txt', '../notes.txt', '~someone/private', '/tmp/a\0b',
    '/tmp/..//server/share', '~/../a.txt', 'file :///tmp/example.pdf',
  ]) {
    assert.equal(localFileURL(input), null, input);
    assert.equal(resolveAddress(input), null, input);
    assert.equal(websiteURL(input), null, input);
  }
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
    '  ', 'javascript:alert(1)', 'javascript:alert(1) 设计', 'tauri://localhost',
    'data:text/html,hello', 'https://', 'https://name:pass@example.com/', 'name:pass@example.com',
    'site:pass@example.com', 'site://example.com', 'filetype://localhost',
  ]) {
    assert.equal(resolveAddress(input), null, input);
    assert.equal(websiteURL(input), null);
  }
});
