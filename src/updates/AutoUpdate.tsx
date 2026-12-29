import { createContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { isTauri } from '@tauri-apps/api/core';
import { check } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { createUpdateController } from './update-controller';
import { initialGuidePage } from './release-guide-state';
import './auto-update.css';

const updater = createUpdateController({ check, relaunch });
const CHECK_INTERVAL = 4 * 60 * 60 * 1000;

type GuideState = { page:number; select:(page:number|null) => void };
export const ReleaseGuideContext = createContext<GuideState|null>(null);

// The main window owns this launch's page. Do not persist it across restarts.
export function ReleaseGuideProvider({ main, children }: { main:boolean; children:ReactNode }) {
  const [page, select] = useState<number|null>(null);
  useEffect(() => {
    if (!main || !isTauri()) return;
    let active = true;
    void getVersion().then(version => {
      if (active) select(initialGuidePage(version));
    }).catch(() => { /* Missing version information must not block the browser. */ });
    return () => { active = false; };
  }, [main]);

  return <ReleaseGuideContext.Provider value={page === null ? null : {page, select}}>
    {children}
  </ReleaseGuideContext.Provider>;
}

export default function AutoUpdate() {
  useEffect(() => {
    if (!isTauri()) return;
    const manual = () => { void updater.checkForUpdates({ manual:true }); };
    window.addEventListener('tabbit-check-for-updates', manual);
    if (import.meta.env.DEV) return () => window.removeEventListener('tabbit-check-for-updates', manual);
    let lastCheck = 0;
    const automatic = () => {
      if (!navigator.onLine || document.hidden || Date.now() - lastCheck < CHECK_INTERVAL) return;
      lastCheck = Date.now();
      void updater.checkForUpdates();
    };
    const start = window.setTimeout(automatic, 15000);
    const interval = window.setInterval(automatic, CHECK_INTERVAL);
    window.addEventListener('online', automatic);
    document.addEventListener('visibilitychange', automatic);
    return () => {
      window.clearTimeout(start); window.clearInterval(interval);
      window.removeEventListener('online', automatic);
      document.removeEventListener('visibilitychange', automatic);
      window.removeEventListener('tabbit-check-for-updates', manual);
    };
  }, []);
  return null;
}

// The scheduler lives in the main window. Only the active new tab presents its state.
export function UpdateNotice() {
  const state = useSyncExternalStore(updater.subscribe, updater.getSnapshot);
  const { phase, visible, error, version, received, total } = state;
  useEffect(() => {
    if (!visible || (phase !== 'current' && error !== 'check')) return;
    const timer = window.setTimeout(updater.dismiss, 8000);
    return () => window.clearTimeout(timer);
  }, [visible, phase, error]);

  if (!visible || !isTauri()) return null;

  const retry = async () => {
    await updater.checkForUpdates({ manual:true });
    // A newer release may have replaced the one the user chose to download.
    const next = updater.getSnapshot();
    if (error === 'download' && next.phase === 'available' && next.version === version) {
      await updater.installUpdate();
    }
  };
  const updating = phase === 'downloading' || phase === 'installing';
  const progress = phase === 'installing' ? 100 : total ? Math.min(100, Math.floor(received / total * 100)) : undefined;
  const title = phase === 'available' ? '发现新版本'
    : updating ? '正在更新'
    : error === 'install' ? '安装未完成'
    : error === 'restart' ? '重启失败'
    : phase === 'installed' ? '更新完成'
    : phase === 'restarting' ? '正在重启'
    : phase === 'checking' ? '正在检查更新'
    : phase === 'current' ? '已经是最新版本'
    : error === 'download' ? '更新下载失败' : '暂时无法检查更新';

  return <aside className="app-update-notice" aria-label="应用更新">
    <span className="app-update-logo" aria-hidden="true"/>
    <strong role="status">{title}</strong>
    {phase === 'available' && <span className="app-update-detail" title={version}>{version}</span>}
    {updating && <>
      <div className="app-update-track" role="progressbar" aria-label="更新进度" aria-valuenow={progress}>
        <span style={{width: progress === undefined ? undefined : progress + '%'}}/>
      </div>
      <span className="app-update-value">{phase === 'installing' ? '安装中' : progress === undefined ? '下载中' : progress + '%'}</span>
    </>}
    {phase === 'installed' && !error && <span className="app-update-detail">重启后生效</span>}
    {(phase === 'available' || phase === 'ready') &&
      <button type="button" onClick={updater.installUpdate}>{error ? '重试安装' : '立即更新'}</button>}
    {phase === 'installed' &&
      <button type="button" onClick={updater.restart}>{error ? '重试重启' : '立即重启'}</button>}
    {phase === 'error' && <button type="button" onClick={retry}>重试</button>}
  </aside>;
}
