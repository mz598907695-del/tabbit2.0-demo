import { X } from './icons';
import './overlays.css';

export default function PanelCloseButton({ label, onClose }) {
  return <button className="overlay-panel-close" type="button" aria-label={label} onClick={onClose}>
    <X size={16} />
  </button>;
}
