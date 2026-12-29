import test from 'node:test';
import assert from 'node:assert/strict';
import { createUpdateController } from '../../src/updates/update-controller.js';
import { createUpdateManifest } from '../lib/update-manifest.mjs';

function fixture(overrides = {}) {
  const calls = { check:0, download:0, install:0, relaunch:0, close:0 };
  const candidate = {
    version:'0.1.3',
    async download(onEvent) {
      calls.download++;
      if (overrides.download) return overrides.download(onEvent);
      onEvent({ event:'Started', data:{ contentLength:100 } });
      onEvent({ event:'Progress', data:{ chunkLength:100 } });
      onEvent({ event:'Finished' });
    },
    async install() { calls.install++; return overrides.install?.(); },
    async close() { calls.close++; },
  };
  const controller = createUpdateController({
    check:async () => { calls.check++; return overrides.check ? overrides.check() : { ...candidate }; },
    relaunch:async () => { calls.relaunch++; return overrides.relaunch?.(); },
  });
  return { calls, controller };
}

test('checking announces the version, update installs on request, and restart requires a separate click', async () => {
  const { controller, calls } = fixture();
  await controller.installUpdate();
  await controller.checkForUpdates();
  assert.equal(controller.getSnapshot().phase, 'available');
  assert.equal(controller.getSnapshot().version, '0.1.3');
  assert.equal(controller.getSnapshot().visible, true);
  await controller.restart();
  await controller.checkForUpdates();
  await controller.checkForUpdates({ manual:true });
  assert.deepEqual(calls, { check:1, download:0, install:0, relaunch:0, close:0 });

  await controller.installUpdate();
  assert.equal(controller.getSnapshot().phase, 'installed');
  assert.equal(controller.getSnapshot().visible, true);
  await controller.installUpdate();
  await controller.checkForUpdates({ manual:true });
  assert.equal(controller.getSnapshot().phase, 'installed');
  assert.deepEqual(calls, { check:1, download:1, install:1, relaunch:0, close:1 });
  await controller.restart();
  assert.equal(calls.relaunch, 1);
});

test('manual and automatic checks share one in-flight check and show the manual result', async () => {
  const check = Promise.withResolvers();
  const { controller, calls } = fixture({ check:() => check.promise });
  const first = controller.checkForUpdates();
  assert.equal(controller.getSnapshot().visible, false);
  const second = controller.checkForUpdates({ manual:true });
  assert.equal(first, second);
  assert.equal(controller.getSnapshot().visible, true);
  check.resolve(null);
  await first;
  assert.equal(calls.check, 1);
  assert.equal(controller.getSnapshot().phase, 'current');
  assert.equal(controller.getSnapshot().visible, true);
  controller.dismiss();
  assert.equal(controller.getSnapshot().visible, false);
});

test('no-update and check failures stay quiet during automatic checks', async () => {
  let fail = false;
  const controller = createUpdateController({ check:async () => { if (fail) throw Error('offline'); return null; }, relaunch:async () => {} });
  await controller.checkForUpdates(); assert.equal(controller.getSnapshot().phase, 'current'); assert.equal(controller.getSnapshot().visible, false);
  fail = true; await controller.checkForUpdates(); assert.equal(controller.getSnapshot().phase, 'error'); assert.equal(controller.getSnapshot().visible, false);
  await controller.checkForUpdates({ manual:true }); assert.equal(controller.getSnapshot().visible, true);
});

test('download progress tracks real bytes and Finished alone cannot authorize an install', async () => {
  const verified = Promise.withResolvers();
  const started = Promise.withResolvers();
  const { controller, calls } = fixture({
    download:onEvent => { started.resolve(onEvent); return verified.promise; },
  });
  await controller.checkForUpdates({ manual:true });
  const first = controller.installUpdate();
  const send = await started.promise;
  send({ event:'Started', data:{ contentLength:100 } });
  send({ event:'Progress', data:{ chunkLength:20 } });
  send({ event:'Progress', data:{ chunkLength:40 } });
  assert.equal(controller.getSnapshot().phase, 'downloading');
  assert.equal(controller.getSnapshot().total, 100);
  assert.equal(controller.getSnapshot().received, 60);
  assert.equal(controller.installUpdate(), first);
  const check = controller.checkForUpdates({ manual:true });
  send({ event:'Progress', data:{ chunkLength:40 } });
  send({ event:'Finished' });
  assert.equal(calls.install, 0);
  assert.equal(calls.relaunch, 0);
  verified.resolve();
  await Promise.all([first, check]);
  assert.equal(controller.getSnapshot().phase, 'installed');
  assert.deepEqual(calls, { check:1, download:1, install:1, relaunch:0, close:1 });
});

test('downloads with no content length remain indeterminate and can finish successfully', async () => {
  let progress;
  const { controller } = fixture({ download:onEvent => {
    onEvent({ event:'Started', data:{} });
    onEvent({ event:'Progress', data:{ chunkLength:27 } });
    progress = controller.getSnapshot();
    onEvent({ event:'Finished' });
  } });
  await controller.checkForUpdates();
  await controller.installUpdate();
  assert.equal(progress.total, 0);
  assert.equal(progress.received, 27);
  assert.equal(controller.getSnapshot().phase, 'installed');
});

test('a failed download/signature verification never reaches ready or install and releases resources', async () => {
  const { controller, calls } = fixture({ download:async onEvent => { onEvent({ event:'Finished' }); throw Error('bad signature'); } });
  await controller.checkForUpdates();
  await controller.installUpdate();
  assert.equal(controller.getSnapshot().phase, 'error'); assert.equal(controller.getSnapshot().error, 'download');
  assert.equal(controller.getSnapshot().visible, true);
  await controller.installUpdate();
  await controller.restart();
  assert.deepEqual(calls, { check:1, download:1, install:0, relaunch:0, close:1 });
});

test('a new download after failure resets progress and ignores events from the released candidate', async () => {
  let previous, progress;
  const { controller, calls } = fixture({ download:onEvent => {
    if (!previous) {
      previous = onEvent;
      onEvent({ event:'Started', data:{ contentLength:100 } });
      onEvent({ event:'Progress', data:{ chunkLength:50 } });
      throw Error('offline');
    }
    onEvent({ event:'Started', data:{ contentLength:80 } });
    previous({ event:'Progress', data:{ chunkLength:20 } });
    onEvent({ event:'Progress', data:{ chunkLength:10 } });
    progress = controller.getSnapshot();
  } });
  await controller.checkForUpdates();
  await controller.installUpdate();
  assert.equal(controller.getSnapshot().error, 'download');
  await controller.checkForUpdates({ manual:true });
  await controller.installUpdate();
  assert.equal(progress.total, 80);
  assert.equal(progress.received, 10);
  assert.equal(controller.getSnapshot().phase, 'installed');
  assert.deepEqual(calls, { check:2, download:2, install:1, relaunch:0, close:2 });
});

test('failed relaunch retries only restart, without reinstalling the app', async () => {
  const { controller, calls } = fixture({ relaunch:() => { if (calls.relaunch === 1) throw Error('restart failed'); } });
  await controller.checkForUpdates(); await controller.installUpdate();
  assert.equal(calls.relaunch, 0);
  await controller.restart();
  assert.equal(controller.getSnapshot().phase, 'installed'); assert.equal(controller.getSnapshot().error, 'restart');
  await controller.restart();
  assert.deepEqual(calls, { check:1, download:1, install:1, relaunch:2, close:1 });
});

test('failed installation keeps the verified download for retry and never restarts', async () => {
  const { controller, calls } = fixture({ install:() => { if (calls.install === 1) throw Error('write denied'); } });
  await controller.checkForUpdates(); await controller.installUpdate();
  assert.equal(controller.getSnapshot().phase, 'ready'); assert.equal(controller.getSnapshot().error, 'install');
  assert.equal(calls.relaunch, 0); assert.equal(calls.close, 0);
  await controller.restart();
  await controller.checkForUpdates();
  await controller.installUpdate();
  assert.equal(controller.getSnapshot().phase, 'installed');
  assert.equal(controller.getSnapshot().error, '');
  assert.deepEqual(calls, { check:1, download:1, install:2, relaunch:0, close:1 });
});

test('multiple clicks cannot install or restart the same update twice', async () => {
  const installing = Promise.withResolvers();
  const finish = Promise.withResolvers();
  const restarting = Promise.withResolvers();
  const { controller, calls } = fixture({
    install:() => { installing.resolve(); return finish.promise; },
    relaunch:() => restarting.promise,
  });
  await controller.checkForUpdates();
  const first = controller.installUpdate();
  await installing.promise;
  assert.equal(controller.getSnapshot().phase, 'installing');
  assert.equal(controller.installUpdate(), first);
  assert.equal(calls.install, 1);
  finish.resolve();
  await first;
  assert.equal(calls.relaunch, 0);
  const restart = controller.restart();
  assert.equal(controller.restart(), restart);
  restarting.resolve();
  await restart;
  assert.equal(calls.relaunch, 1);
});

test('release manifests require a real version, HTTPS URL and signature contents', () => {
  const args = { version:'0.1.3', url:'https://example.com/release/app.tar.gz', signature:'c2lnbmF0dXJl', date:new Date('2026-11-11T00:00:00Z') };
  assert.equal(createUpdateManifest(args).platforms['darwin-aarch64'].signature, args.signature);
  for (const invalid of [{ version:'latest' },{ url:'http://example.com/app.tar.gz' },{ url:'https://user:token@example.com/app.tar.gz' },{ signature:'/tmp/app.sig' },{ signature:'' }]) assert.throws(() => createUpdateManifest({ ...args, ...invalid }));
});
