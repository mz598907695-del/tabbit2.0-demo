import {createContext, useContext, useState, type Dispatch, type SetStateAction} from 'react';

export type RightPanel = 'chat' | 'theme' | null;
export const RightPanelContext = createContext<[RightPanel, Dispatch<SetStateAction<RightPanel>>] | null>(null);

export function useThemePanel() {
  const shared = useContext(RightPanelContext);
  const standalone = useState<RightPanel>(null);
  const [panel,setPanel] = shared ?? standalone;
  function setThemeOpen(open:boolean) {
    setPanel(current => open ? 'theme' : current === 'theme' ? null : current);
  }
  return [panel === 'theme', setThemeOpen] as const;
}
