import { useEffect, useRef, useState } from 'react';
import { nativeMac, openSheet } from './nativeSurfaces';
import CreateSpaceDialog from './CreateSpaceDialog';
import DeleteSpaceDialog from './DeleteSpaceDialog';
import EditSpaceDialog from './EditSpaceDialog';
import { spaceColors } from './spaceColors';
import { spaceIconByName, spaceIconOptions } from './spaceIcons';

type Props =
  | ({ kind: 'create' } & React.ComponentProps<typeof CreateSpaceDialog>)
  | ({ kind: 'edit' } & React.ComponentProps<typeof EditSpaceDialog>)
  | ({ kind: 'delete' } & React.ComponentProps<typeof DeleteSpaceDialog>);

function sheetRequest(props: Props) {
  const dark = document.documentElement.dataset.mode === 'dark';
  const request = { kind: props.kind, dark };
  if (props.kind !== 'edit') return request;
  const { name, icon } = props.space;
  const selected = spaceIconOptions.findIndex(item => item.src === icon);
  if (selected < 0) throw new Error('Unknown space icon');
  return { ...request, name, selected };
}

export default function SpaceDialog(props: Props) {
  const [web, setWeb] = useState(() => !nativeMac);
  const latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    if (web) return;
    let active = true;
    async function open() {
      await Promise.resolve();
      if (!active) return;
      const result = await openSheet(sheetRequest(latest.current), () => active);
      if (!active) return;
      const current = latest.current;
      if (!result) return current.onCancel();
      const [name, index] = result;
      if (current.kind === 'delete') current.onConfirm();
      else if (current.kind === 'create') {
        const created = JSON.parse(name);
        current.onConfirm(created.name, spaceColors[index].color, spaceIconByName[created.iconName]);
      } else current.onConfirm({ ...current.space, name, icon: spaceIconOptions[index].src });
    }
    open().catch(error => {
      console.warn('Native space dialog unavailable', error);
      if (active) setWeb(true);
    });
    return () => { active = false; };
  }, [web]);

  if (!web) return null;
  if (props.kind === 'create') return <CreateSpaceDialog {...props}/>;
  if (props.kind === 'edit') return <EditSpaceDialog {...props}/>;
  return <DeleteSpaceDialog {...props}/>;
}
