/** Checks are automatic. Installing and relaunching each require a separate user action. */
export function createUpdateController({ check, relaunch }) {
  let state = { phase:'idle', visible:false, version:'', received:0, total:0, error:'' };
  let candidate = null;
  let pendingCheck = null;
  let pendingInstall = null;
  let pendingRestart = null;
  const listeners = new Set();
  const publish = patch => {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  };
  const release = async update => { await update.close().catch(() => {}); };

  function checkForUpdates({ manual = false } = {}) {
    if (pendingRestart) return pendingRestart;
    if (pendingInstall) return pendingInstall;
    if (pendingCheck || candidate || state.phase === 'installed') {
      if (manual) publish({ visible:true });
      return pendingCheck ?? Promise.resolve();
    }
    publish({ phase:'checking', visible:manual, version:'', received:0, total:0, error:'' });
    pendingCheck = (async () => {
      try {
        candidate = await check({ timeout:15000 });
        if (!candidate) { publish({ phase:'current' }); return; }
        publish({ phase:'available', visible:true, version:candidate.version });
      } catch {
        publish({ phase:'error', error:'check' });
      }
    })().finally(() => { pendingCheck = null; });
    return pendingCheck;
  }

  function installUpdate() {
    if (pendingInstall) return pendingInstall;
    if (!candidate || (state.phase !== 'available' && state.phase !== 'ready')) return Promise.resolve();
    const update = candidate;
    pendingInstall = (async () => {
      if (state.phase === 'available') {
        publish({ phase:'downloading', visible:true, error:'' });
        try {
          // Finished marks the end of transfer. Only the resolved promise confirms verification.
          await update.download(event => {
            if (state.phase !== 'downloading' || candidate !== update) return;
            if (event.event === 'Started') publish({ total:Math.max(0, event.data.contentLength || 0) });
            if (event.event === 'Progress') publish({ received:state.received + Math.max(0, event.data.chunkLength) });
          }, { timeout:300000 });
        } catch {
          candidate = null;
          await release(update);
          publish({ phase:'error', visible:true, error:'download' });
          return;
        }
      }

      publish({ phase:'installing', visible:true, error:'' });
      try {
        await update.install();
      } catch {
        // Tauri keeps the verified bytes if installation fails.
        publish({ phase:'ready', visible:true, error:'install' });
        return;
      }
      candidate = null;
      await release(update);
      publish({ phase:'installed', visible:true });
    })().finally(() => { pendingInstall = null; });
    return pendingInstall;
  }

  function restart() {
    if (pendingRestart) return pendingRestart;
    if (state.phase !== 'installed' || pendingInstall) return Promise.resolve();
    publish({ phase:'restarting', visible:true, error:'' });
    pendingRestart = relaunch().catch(() => {
      publish({ phase:'installed', visible:true, error:'restart' });
    }).finally(() => { pendingRestart = null; });
    return pendingRestart;
  }

  return {
    getSnapshot:() => state,
    subscribe:listener => { listeners.add(listener); return () => listeners.delete(listener); },
    checkForUpdates, installUpdate, restart,
    dismiss:() => { if (!pendingInstall && !pendingRestart) publish({ visible:false }); },
  };
}
