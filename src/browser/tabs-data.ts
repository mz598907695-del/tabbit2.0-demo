// Seed tab data and session layouts shared by horizontal/vertical navigation.
export const AGENT_TAB_ID = "notion-loose";
export const isAgentTab = (id: string) => id === AGENT_TAB_ID || id.startsWith("agent-task:");
export function agentTabPage(id: string, fallback?: number) {
  return id.startsWith("agent-task:") ? Number(id.split(":")[2]) : fallback;
}
export const BRAND_GROUP_ID = "group:brand";
export const INTERNAL_TAB_EVENT = "tabbit-open-internal-tab";
export const BOOKMARKS_TAB_ID = "internal:bookmarks";
export const internalTabTitle = (id: string) => id === BOOKMARKS_TAB_ID ? "收藏管理" : undefined;
export const GROUP_DIVIDER_SPACE = 10.5;
export type DemoGroup = { label: string; color: string; expanded: boolean; tabs: { id: string; title: string }[] };
export const isTabGroup = (id: string) => id.startsWith("group:");
export const isNewTabId = (id: string) => !id || id === "new" || id.endsWith(":new") || /^[a-f0-9]{8}-/i.test(id);
export type SpaceTabs = { groups: Record<string, DemoGroup>; loose: { id: string; title: string }[] };
export const emptySpaceTabs = (): SpaceTabs => ({ groups: {}, loose: [] });
// Each demo uses its own zero-based space IDs, including the default space.
function createTabStore() {
  const SPACE_TABS: SpaceTabs[] = [emptySpaceTabs()];
  const spaceTabLayouts = new Map<number, { tabs: string[]; groups: Record<string, DemoGroup> }>();
  function saveLayout(spaceId:number, tabs:string[], groups:Record<string, DemoGroup>) {
    spaceTabLayouts.set(spaceId, {tabs, groups});
    window.dispatchEvent(new Event('tabbit-layout-change'));
  }
  const initialSpaceTab = (space: number) =>
    SPACE_TABS[space].loose.some(tab => tab.id === AGENT_TAB_ID) ? AGENT_TAB_ID : "new";
  const initialSpaceTabs = (space: number) => {
    const seed = SPACE_TABS[space];
    const first = initialSpaceTab(space);
    return [first, ...Object.keys(seed.groups), ...seed.loose.filter(tab => tab.id !== first).map(tab => tab.id)];
  };

  // Append to the live layout so collapsed groups, reordered tabs and manual tabs survive.
  function appendAgentGroups(space: number, offset: number, count: number, titles: string[]) {
    const colors = ['#008cff', '#ff8928', '#00b596', '#e76386'];
    const layout = spaceTabLayouts.get(space) ?? { tabs:initialSpaceTabs(space), groups:SPACE_TABS[space].groups };
    const tabs = offset === 0 ? layout.tabs.filter(id => id !== 'new') : [...layout.tabs];
    const groups = { ...layout.groups };
    let first = '';
    for (let i = offset; i < offset + count; i++) {
      const page = i % titles.length;
      const id = 'agent-task:' + i + ':' + page;
      const group = 'group:agent-' + i;
      first ||= id;
      tabs.push(group);
      groups[group] = {
        label: '任务 ' + (i + 1), color: colors[i % colors.length], expanded: true,
        tabs: [{ id, title: titles[page] }],
      };
    }
    SPACE_TABS[space].groups = groups;
    spaceTabLayouts.set(space, { tabs, groups });
    return first;
  }
  return { SPACE_TABS, spaceTabLayouts, saveLayout, initialSpaceTab, initialSpaceTabs, appendAgentGroups };
}

const multiSpaceTabs = createTabStore();
const groupedTaskTabs = createTabStore();
export const tabStoreFor = (plan?:string) => plan === '2' ? groupedTaskTabs : multiSpaceTabs;
