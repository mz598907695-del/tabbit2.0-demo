import SpaceIcon, { type SpaceAppearance } from "./SpaceIcon";
import { spaceIconOptions } from "./spaceIcons";

export type PickIcon = (anchor: DOMRect, current: string) => Promise<string | undefined>;

type Props = {
  space: SpaceAppearance;
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
  pickIcon?: PickIcon;
  onChange: (icon: string) => void;
};

export default function SpaceIconControl({ space, pickerOpen, setPickerOpen, pickIcon, onChange }: Props) {
  return <div className="edit-space-icon-control">
    <button type="button" className="edit-space-icon-button" aria-label="选择空间图标" aria-expanded={pickerOpen} onClick={async event => {
      if (!pickIcon) return setPickerOpen(!pickerOpen);
      if (pickerOpen) return;
      setPickerOpen(true);
      try {
        const icon = await pickIcon(event.currentTarget.getBoundingClientRect(), space.icon);
        if (icon) onChange(icon);
      } finally {
        setPickerOpen(false);
      }
    }}><SpaceIcon space={space}/></button>
    {pickerOpen && !pickIcon && <div className="dropdown-panel edit-space-icon-picker" role="group" aria-label="空间图标">
      <div className="edit-space-icon-grid">
      {spaceIconOptions.map((icon) => <button key={icon.name} type="button" className={space.icon === icon.src ? "selected" : ""} aria-label={`选择${icon.name}`} aria-pressed={space.icon === icon.src} onClick={() => { onChange(icon.src); setPickerOpen(false); }}><img src={icon.src} alt="" draggable={false}/></button>)}
      </div>
    </div>}
  </div>;
}
