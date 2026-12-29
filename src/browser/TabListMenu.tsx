import DropdownPanel from '../DropdownPanel';
import { Check } from '../personalized-home-2-0/icons';
import { TabFavicon } from './BrowserIcons';
import type { TabListData } from './menuTypes';
import './tab-list.css';

export default function TabListMenu({ data, onSelect, onClose }: {
  data: TabListData; onSelect: (index: number) => void; onClose: () => void;
}) {
  return <DropdownPanel className="tab-list-panel" label="所有标签页" onClose={onClose}>
    <div className="tab-list-heading dropdown-heading">所有标签页 <span>{data.tabs.length}</span></div>
    {data.tabs.map(({id, title, fileIcon}, index) => <button key={id} className={data.selectedTab === id ? "selected" : ""}
      onClick={() => onSelect(index)}>
      <span className="dropdown-item-content">
        {fileIcon ? <img src={fileIcon} alt="" draggable={false}/> : <TabFavicon id={id} className="tab-list-icon"/>}
        <span>{title}</span>
      </span>
      <span className="tab-list-number">{index + 1}</span>
      <span className="dropdown-item-trailing">{data.selectedTab === id && <Check size={16}/>}</span>
    </button>)}
  </DropdownPanel>;
}
