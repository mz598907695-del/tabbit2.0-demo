import type { Mode } from './types';

export type TabListData = {
  kind:'tabs';
  tabs:{id:string; title:string}[];
  selectedTab:string;
  iconColor:string;
};
export type ChoiceData = {
  kind:'choice';
  className:string;
  heading:string;
  label:string;
  labels:string[];
  checked:number;
};
type ModelSelection = {multiple:boolean; models:string[]};
export type ActionsData = {
  kind:'history';
  label:string;
  rows:{label:string; icon?:keyof typeof import('./actionIcons').actionIcons; iconName?:string; danger?:boolean; disabled?:boolean}[];
};
export type MenuData = {kind:'notifications';initialEntry?:string} | ActionsData | {kind:'model';selection:ModelSelection} | {kind:'approval';policy:string} | ChoiceData | TabListData | { kind:'ideas'|'more'|'profile' } | {
  kind:'space';
  plan?:string;
  mode:Mode;
  hasGroups:boolean;
  selectedSpace:number;
  visibleSpaceIds:number[];
  spaces:import('../SpaceIcon').SpaceAppearance[];
};
export type MenuAction = {selection:ModelSelection; keepOpen:boolean} | 'close'|'escape'|'custom'|'official'|'horizontal'|'vertical'|'overview'|'expand'|'collapse'|'create'|'edit'|'delete'|number;
