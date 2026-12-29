import { build, defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error type error without @types/node package
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: [react(), embeddedDocument('menu', 'src/browser/menuDocument.tsx'), embeddedDocument('space-dialog', 'src/spaceDialogDocument.tsx')],
  build: { rollupOptions: { input: ['index.html', 'bookmarks.html'] } },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));

// A standalone document lets the isolated popover reuse the React menus offline,
// without granting its web view access to the main window's Tauri bridge.
function embeddedDocument(name:string, entry:string): Plugin {
  const id = `virtual:${name}-document`;
  return {
    name:id,
    resolveId(source) { if (source === id) return '\0' + id; },
    hotUpdate({ modules }) {
      // Fast Refresh can stop at the React component before reaching the
      // standalone menu. Rebuild it alongside the main window's update.
      if (name !== 'menu') return;
      const menu = this.environment.moduleGraph.getModuleById('\0' + id);
      if (menu && !modules.includes(menu) && modules.some(module => menu.importedModules.has(module))) {
        return [...modules, menu];
      }
    },
    async load(source) {
      if (source !== '\0' + id) return;
      const result = await build({
        configFile:false, publicDir:false, logLevel:'error',
        oxc:{jsx:{development:false}},
        resolve:{alias:{'/personalized-home-2-0/':process.cwd()+'/public/personalized-home-2-0/'}},
        define:{'process.env.NODE_ENV':'"production"'},
        build:{ write:false, lib:{entry, formats:['iife'], name:'TabbitMenu'} },
      });
      const bundle = Array.isArray(result) ? result[0] : result;
      if (!('output' in bundle)) throw new Error(`Expected a single build for ${id}`);
      let script = '', styles = '';
      for (const file of bundle.output) {
        if (file.type === 'chunk') {
          script += file.code;
          for (const path of file.moduleIds) if (path.includes('/src/')) this.addWatchFile(path.split('?')[0]);
        } else if (file.fileName.endsWith('.css')) styles += file.source;
      }
      const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:">
<style>${styles}</style></head><body><div id="menu"></div><div class="personalized-home"></div>
<script>${script.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
      return 'export default ' + JSON.stringify(html);
    },
  };
}
