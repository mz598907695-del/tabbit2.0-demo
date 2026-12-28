import paths from './bookmark-glyphs.json';

// Outlined paths from tab-web's WorkspaceGlyph use a 1024-unit grid.
export default function BookmarkGlyph({ name, size = 16, ...props }) {
  return <svg {...props} aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 1024 1024">
    <path d={paths[name]} fill="currentColor" stroke="none"/>
  </svg>;
}
