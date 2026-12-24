import { tabStoreFor } from './tabs-data';
import { createContext, useContext } from 'react';
import { spaceIconByName } from '../spaceIcons';
import type { SpaceAppearance } from '../SpaceIcon';

export const defaultSpaceAppearances: SpaceAppearance[] = [
  { name: "默认空间", icon: spaceIconByName["店铺"] },
];
export const SpaceContext = createContext<{ plan?: string; switchPlan?: (plan: string) => void; startAgentTask?: (count: number) => void; selectedSpace: number; selectSpace: (index: number) => void; visibleSpaceIds: number[]; spaces: SpaceAppearance[] }>({ selectedSpace: 0, selectSpace: () => {}, visibleSpaceIds: defaultSpaceAppearances.map((_, index) => index), spaces: defaultSpaceAppearances });

export function useSpaceTabs() {
  return tabStoreFor(useContext(SpaceContext).plan);
}
