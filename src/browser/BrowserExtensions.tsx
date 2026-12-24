import { Puzzle } from 'lucide-react';
import extensionIcon from '../assets/pinned-extension.svg';
import './browser-extensions.css';

/** Compact pinned-extension strip beside the browser's account controls. */
export default function BrowserExtensions() {
  return <div className="toolbar-extensions" role="group" aria-label="插件">
    <button type="button" className="toolbar-icon-button" aria-label="已固定的插件">
      <img src={extensionIcon} alt="" width="16" height="16" draggable="false"/>
    </button>
    <button type="button" className="toolbar-icon-button" aria-label="扩展程序" title="扩展程序"><Puzzle aria-hidden="true"/></button>
  </div>;
}
