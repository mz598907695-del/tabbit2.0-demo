import "./styles/floating-glass.css";
import { warmSurfaces } from './nativeSurfaces';
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { loadSpaceWindow } from "./browser/spaceWindows";
import { initializeDemoDefaults } from "./demoDefaults";
import { applyExistingTokenMode, readWindowAppearance } from "./windowAppearance";
import { reflectPageActivity } from "./pageActivity";
import { prepareOfficialWallpaperMedia } from "./personalized-home-2-0/themes/officialWallpapers";
import AutoUpdate from './updates/AutoUpdate';

initializeDemoDefaults(localStorage, !import.meta.env.DEV);
applyExistingTokenMode(readWindowAppearance());
reflectPageActivity();
const [initialSpace] = await Promise.all([loadSpaceWindow(), prepareOfficialWallpaperMedia()]);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App initialSpace={initialSpace}/>
    {!initialSpace && <AutoUpdate/>}
  </React.StrictMode>,
);

requestAnimationFrame(warmSurfaces);
