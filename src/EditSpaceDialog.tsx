import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SpaceAppearance } from "./SpaceIcon";
import SpaceIconControl, { type PickIcon } from "./SpaceIconControl";
import "./DeleteSpaceDialog.css";
import "./EditSpaceDialog.css";

type EditProps = {
  space: SpaceAppearance;
  onCancel: () => void;
  onConfirm: (space: SpaceAppearance) => void;
  pickIcon?: PickIcon;
};

export default function EditSpaceDialog({ space, onCancel, onConfirm, pickIcon }: EditProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(space);
  const [pickerOpen, setPickerOpen] = useState(false);
  const valid = Boolean(draft.name.trim());
  const save = () => { if (valid) onConfirm({ ...draft, name: draft.name.trim() }); };
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.select();
    const close = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); onCancel(); };
    const keydown = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "w") close(event); };
    window.addEventListener("tabbit-close-tab", close, true);
    window.addEventListener("keydown", keydown, true);
    return () => { window.removeEventListener("tabbit-close-tab", close, true); window.removeEventListener("keydown", keydown, true); dialog.close(); };
  }, [onCancel]);

  return createPortal(<dialog ref={ref} tabIndex={-1} className="space-sheet delete-space-dialog edit-space-dialog" aria-label="编辑空间" onCancel={(event) => { event.preventDefault(); if (pickerOpen) setPickerOpen(false); else onCancel(); }} onPointerDown={(event) => {
    if (!(event.target as HTMLElement).closest("input, button, label, .edit-space-input-row, .edit-space-icon-picker")) {
      inputRef.current?.setSelectionRange(inputRef.current.selectionEnd ?? 0, inputRef.current.selectionEnd ?? 0);
      ref.current?.focus({ preventScroll: true });
    }
  }} onClick={(event) => { if (!(event.target as HTMLElement).closest(".edit-space-icon-control")) setPickerOpen(false); }}>
    <div className="edit-space-field">
      <div id="edit-space-name-label" className="edit-space-label">空间名称</div>
      <div className="edit-space-input-row">
        <SpaceIconControl space={draft} pickerOpen={pickerOpen} setPickerOpen={setPickerOpen} pickIcon={pickIcon}
          onChange={icon => setDraft(current => ({ ...current, icon }))}/>
        <input ref={inputRef} id="edit-space-name" aria-labelledby="edit-space-name-label" value={draft.name} maxLength={24} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); save(); } }}/>
      </div>
    </div>
    <div className="delete-space-actions edit-space-actions">
      <button type="button" className="delete-space-cancel" onClick={onCancel}>取消</button>
      <button type="button" className="edit-space-confirm" disabled={!valid} onClick={save}>确认修改</button>
    </div>
  </dialog>, document.body);
}
