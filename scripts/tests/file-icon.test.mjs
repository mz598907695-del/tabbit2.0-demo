import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/browser/fileIcon.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module:ts.ModuleKind.ESNext, target:ts.ScriptTarget.ES2022 } }).outputText;
const { fileIcon } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

test('local favicons use the eight file-reference icons from the unified preview', () => {
  const dir = new URL('../../public/file-icons/', import.meta.url);
  const groups = {
    code:'html md json js ts tsx jsx css xml', document:'doc docx',
    spreadsheet:'xls xlsx xlsm csv', presentation:'pdf ppt pptx',
    image:'png jpg jpeg webp gif', ebook:'epub', text:'txt', generic:'zip unknown',
  };
  for (const [kind, extensions] of Object.entries(groups)) {
    for (const ext of extensions.split(' ')) {
      assert.equal(fileIcon('file:///tmp/测试.' + ext), '/file-icons/' + kind + '.svg');
    }
    const svg = readFileSync(new URL(kind + '.svg', dir), 'utf8');
    assert.match(svg, /^<svg [^>]*viewBox="0 0 48 48".*<\/svg>\s*$/s);
  }
  assert.deepEqual(readdirSync(dir).filter(name=>name.endsWith('.svg')).sort(), Object.keys(groups).map(k=>k+'.svg').sort());
});

test('file favicon uses the decoded filename only, ignoring folders, queries and fragments', () => {
  for (const [path, expected] of [
    ['文件引用图标统一预览.HTML#图片.png', 'code'],
    ['%E9%9B%AA%E5%B1%B1%2EJPEG?x=.js', 'image'],
    ['报告.PdF#page=2', 'presentation'],
    ['folder.pdf/README', 'generic'],
    ['.png', 'generic'],
    ['invalid%zz.jpg', 'generic'],
  ]) assert.equal(fileIcon('file:///tmp/' + path), '/file-icons/' + expected + '.svg', path);
});
