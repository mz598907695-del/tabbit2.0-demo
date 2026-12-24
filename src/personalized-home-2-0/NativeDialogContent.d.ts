import type { ComponentType } from 'react';
declare const NativeDialogContent: ComponentType<{
  data: { kind: string }; onCancel: () => void; onAccept: (value: string) => void;
}>;
export default NativeDialogContent;
