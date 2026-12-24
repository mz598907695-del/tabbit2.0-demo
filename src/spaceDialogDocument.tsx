import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import './styles/tokens.css';
import './iconfont.css';
import NativeDialogContent from './personalized-home-2-0/NativeDialogContent';
import './styles/semantic.css';
import './styles/dropdown.css';
import CreateSpaceDialog from './CreateSpaceDialog';
import DeleteSpaceDialog from './DeleteSpaceDialog';
import EditSpaceDialog from './EditSpaceDialog';
import { spaceColors } from './spaceColors';
import { spaceIconOptions } from './spaceIcons';
import './spaceDialogDocument.css';

type SheetMessage = [string, number] | null | { disabled: boolean } | {
  anchor: number[]; selected: number; icons: { name: string; image: string }[];
};
declare const webkit: { messageHandlers: { sheet: { postMessage(value: SheetMessage): void } } };
let completePicker: ((icon?: string) => void) | undefined;
// The bundled mark is SVG and artwork is WebP. Normalize both to Retina PNGs.
let pickerImages: Promise<{ name: string; image: string }[]> | undefined;
async function pickIcon({ x, y, width, height }: DOMRect, current: string) {
  pickerImages ??= Promise.all(spaceIconOptions.map(async ({ name, src }) => {
    const icon = new Image();
    icon.src = src;
    await icon.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 40;
    canvas.getContext('2d')!.drawImage(icon, 0, 0, 40, 40);
    return { name, image: canvas.toDataURL().split(',')[1] };
  }));
  const icons = await pickerImages;
  return new Promise<string | undefined>(resolve => {
    completePicker = resolve;
    webkit.messageHandlers.sheet.postMessage({
      anchor: [x, y, width, height],
      selected: spaceIconOptions.findIndex(option => option.src === current),
      icons,
    });
  });
}
type Request = { kind: 'create' | 'edit' | 'delete' | 'confirm' | 'name' | 'history' | 'usage' | 'connector' | 'bookmark' | 'copy'; name: string; selected: number; dark: boolean };
const finish = (name: string, index: number) => webkit.messageHandlers.sheet.postMessage([name, index]);
const cancel = () => webkit.messageHandlers.sheet.postMessage(null);

function Content({ data }: { data: Request }) {
  switch (data.kind) {
    case 'bookmark':
    case 'copy':
    case 'usage':
    case 'connector':
    case 'confirm':
    case 'name':
    case 'history':
      return <NativeDialogContent data={data} onCancel={cancel} onAccept={value => finish(value, 0)}/>;
    case 'delete':
      return <DeleteSpaceDialog onCancel={cancel} onConfirm={() => finish('', 0)}/>;
    case 'create':
      // The native sheet returns one string and one index. Asset URLs differ between bundles.
      return <CreateSpaceDialog pickIcon={pickIcon} onCancel={cancel} onConfirm={(name, color, icon) => {
        const iconName = spaceIconOptions.find(item => item.src === icon)!.name;
        finish(JSON.stringify({ name, iconName }), spaceColors.findIndex(item => item.color === color));
      }}/>;
    case 'edit':
      return <EditSpaceDialog pickIcon={pickIcon} space={{ name: data.name, icon: spaceIconOptions[data.selected].src }}
        onCancel={cancel} onConfirm={({ name, icon }) => finish(name, spaceIconOptions.findIndex(item => item.src === icon))}/>;
  }
}

// Keep form validation, keyboard activation and the save callbacks in React.
const actions = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.delete-space-actions button'));
function glassActions(dialog: HTMLDialogElement) {
  const buttons = actions();
  if (buttons.length !== 2) return [];
  const top = dialog.getBoundingClientRect().top;
  const channels = (color: string) => color.match(/[\d.]+/g)!.map(Number);
  const layout = buttons.map(button => {
    const { x, y, width, height } = button.getBoundingClientRect();
    const style = getComputedStyle(button);
    return { x, y: y - top, width, height, radius: parseFloat(style.borderRadius),
      title: button.textContent, fill: channels(style.backgroundColor), text: channels(style.color),
      disabled: button.disabled };
  });
  dialog.classList.add('glass-actions');
  const observer = new MutationObserver(() => {
    webkit.messageHandlers.sheet.postMessage({ disabled: buttons[1].disabled });
  });
  observer.observe(buttons[1], { attributeFilter: ['disabled'] });
  return layout;
}

Object.assign(window, {
  finishPicker(index: number) {
    completePicker?.(spaceIconOptions[index]?.src);
    completePicker = undefined;
  },
  activateAction(index: number) { actions()[index]?.click(); },
  renderSheet(data: Request, useGlass: boolean) {
    document.documentElement.dataset.mode = data.dark ? 'dark' : 'light';
    document.querySelector<HTMLElement>('.personalized-home')!.dataset.theme = document.documentElement.dataset.mode;
    const root = createRoot(document.getElementById('menu')!);
    const bookmark = data.kind === 'bookmark' || data.kind === 'copy';
    const workspace = bookmark || data.kind === 'usage' || data.kind === 'connector';
    flushSync(() => root.render(workspace
      ? <div className="personalized-home" data-theme={document.documentElement.dataset.mode}><div className={bookmark ? "bkm-app" : "aiw-content"}><Content data={data}/></div></div>
      : <Content data={data}/>));
    const dialog = document.querySelector('dialog')!;
    if (!dialog.open) throw new Error('Space dialog not mounted');
    return { width: dialog.offsetWidth, height: dialog.offsetHeight, dark: data.dark,
      actions: useGlass ? glassActions(dialog) : [] };
  },
});
