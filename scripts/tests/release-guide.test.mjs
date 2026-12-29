import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/updates/release-guide-state.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: {module:ts.ModuleKind.ESNext, target:ts.ScriptTarget.ES2022} }).outputText;
const {initialGuidePage, guideSlides} = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

test('the tour belongs only to desktop release 0.1.25', () => {
  for (const version of ['0.1.24','0.1.25-beta','0.1.26','0.2.0','1.0.0','unknown','']) {
    assert.equal(initialGuidePage(version), null);
  }
  assert.equal(initialGuidePage('0.1.25'), 0);
});

test('each launch of the featured release starts at the first of three pages', () => {
  assert.deepEqual(guideSlides.map(item => item.title), ['一眼看全所有空间','全新的左右布局','直接打开网页']);
  assert.deepEqual(['0.1.25','0.1.25','0.1.26'].map(initialGuidePage), [0,0,null]);
});
