import WallpaperMedia from './personalized-home-2-0/themes/WallpaperMedia';
import { getWallpaperLayers, type WindowWallpaperState } from './windowWallpaper';

export default function WindowBackground({wallpaper, transition}:WindowWallpaperState) {
  return (
    <div className="container-fill" aria-hidden="true">
      <div className="window-theme-fill"/>
      {getWallpaperLayers(wallpaper, transition).filter(layer => layer.scene.url).map(({ scene, incoming, outgoing }) => (
        <div key={scene.id} className={`container-wallpaper-background${incoming ? ' is-incoming' : ''}${outgoing ? ' is-outgoing' : ''}`}>
          <div className="window-wallpaper-canvas">
            <WallpaperMedia src={scene.url} mimeType={scene.mimeType} posterUrl={scene.posterUrl} data-wallpaper-id={scene.id}/>
          </div>
        </div>
      ))}
    </div>
  );
}
