import type { ComponentType } from 'react';
import type { MenuAction, MenuData } from './menuTypes';
declare const ComposerMenuContent: ComponentType<{
  data: Extract<MenuData, {kind:'model'|'approval'|'chatSettings'}>; send:(action:MenuAction)=>void;
}>;
export default ComposerMenuContent;
