import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { nativeMac, openSheet } from '../nativeSurfaces';
import { NameDialog as WebName, ConfirmDialog as WebConfirm } from './DialogContent';
export { default } from './DialogContent';

// Keep validation and mutations in the originating component. AppKit only
// owns presentation and returns the submitted value or a cancellation.
export function NativeSheet({ request, onSubmit, onClose, children }) {
  const latest = useRef({ request, onSubmit, onClose });
  latest.current = { request, onSubmit, onClose };
  const [web, setWeb] = useState(() => !nativeMac);
  useEffect(() => {
    if (web) return;
    let active = true;
    const opener = document.activeElement;
    async function show() {
      await Promise.resolve();
      if (!active) return;
      const dark = document.documentElement.dataset.mode === 'dark';
      const result = await openSheet({ ...latest.current.request, dark }, () => active);
      if (!active) return;
      if (opener?.isConnected) opener.focus({preventScroll:true});
      // If validation leaves the form open, show its original live error state.
      if (result) latest.current.onSubmit(result[0]);
      else latest.current.onClose();
      if (active) setWeb(true);
    }
    show().catch(error => {
      console.warn('Native dialog unavailable', error);
      if (active) setWeb(true);
    });
    return () => { active = false; };
  }, [web]);
  return web ? children : null;
}

export function NameDialog(props) {
  const submit = useRef(props.onSubmit);
  submit.current = props.onSubmit;
  const {title, value, inputLabel, confirmLabel, onChange, onClose} = props;
  return <NativeSheet request={{kind:'name', title, value, inputLabel, confirmLabel}} onClose={onClose}
    onSubmit={next => {
      flushSync(() => onChange(next));
      submit.current(new Event('submit', {cancelable:true}));
    }}>
    <WebName {...props}/>
  </NativeSheet>;
}

export function ConfirmDialog(props) {
  const {title, description, confirmLabel, danger, onConfirm, onClose} = props;
  if (props.busy || props.error || typeof title !== 'string' || (description && typeof description !== 'string')) {
    return <WebConfirm {...props}/>;
  }
  return <NativeSheet request={{kind:'confirm', title, description, confirmLabel, danger}}
    onSubmit={() => onConfirm()} onClose={onClose}>
    <WebConfirm {...props}/>
  </NativeSheet>;
}
