import "./styles/floating-glass.css";
import { warmSurfaces } from './nativeSurfaces';
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import ChatSidebar from "./browser/ChatSidebar";
import WindowBackground from './WindowBackground';
import { detachedChat, loadChatWindow, closeChatWindow, subscribeChat, readChatWallpaper } from "./browser/chatWindow";
import { loadSpaceWindow } from "./browser/spaceWindows";
import { initializeDemoDefaults } from "./demoDefaults";
import { applyExistingTokenMode, readWindowAppearance } from "./windowAppearance";
import { reflectPageActivity } from "./pageActivity";
import { prepareOfficialWallpaperMedia } from "./personalized-home-2-0/themes/officialWallpapers";
import AutoUpdate, { ReleaseGuideProvider } from './updates/AutoUpdate';

function ChatWindow() {
  const wallpaper = React.useSyncExternalStore(subscribeChat,readChatWallpaper);
  return <main className="glass-surface chat-window" data-tauri-drag-region>
    <WindowBackground {...wallpaper}/>
    <ChatSidebar open onClose={closeChatWindow}/>
  </main>;
}

const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);
if (detachedChat) {
  await loadChatWindow();
  root.render(<ChatWindow/>);
} else {
  initializeDemoDefaults(localStorage, !import.meta.env.DEV);
  applyExistingTokenMode(readWindowAppearance());
  reflectPageActivity();
  const [initialSpace] = await Promise.all([loadSpaceWindow(), prepareOfficialWallpaperMedia()]);

  root.render(
    <React.StrictMode>
      <ReleaseGuideProvider main={!initialSpace}>
        <App initialSpace={initialSpace}/>
      </ReleaseGuideProvider>
      {!initialSpace && <AutoUpdate/>}
    </React.StrictMode>,
  );

  requestAnimationFrame(warmSurfaces);
}
