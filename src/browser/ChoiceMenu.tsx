import { Check } from '../personalized-home-2-0/icons';
import { Fragment } from 'react';
import { actionIcons } from './actionIcons';
import type { ActionsData, ChoiceData } from './menuTypes';
import '../styles/dropdown.css';

export default function ChoiceMenu({data, onSelect}: {data:ChoiceData|ActionsData; onSelect:(index:number)=>void}) {
  return <div className={`dropdown-panel ${data.kind === 'choice' ? data.className : 'action-menu'}`} role="menu" aria-label={data.label}
    onKeyDown={event => {
      const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      const i = items.indexOf(event.currentTarget.ownerDocument.activeElement as HTMLButtonElement);
      const next = {ArrowDown:i+1, ArrowUp:i-1, Home:0, End:items.length-1}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      items[(next + items.length) % items.length]?.focus();
    }}>
    {data.kind === 'choice' ? <>
    <h2 className="dropdown-heading">{data.heading}</h2>
    {data.labels.map((label, index) => <button type="button" key={index} role="menuitemradio"
      aria-checked={data.checked === index} onClick={() => onSelect(index)}>
      <span>{label}</span><span className="dropdown-item-trailing">{data.checked === index && <Check size={16}/>}</span>
    </button>)}
    </> : data.rows.map(({label, icon, iconName, disabled, danger}, index) => {
      const Icon = icon && actionIcons[icon];
      return <Fragment key={index}>
        {data.kind === 'history' && danger && index > 0 && <div className="dropdown-divider-container" role="separator"><div className="dropdown-divider"/></div>}
        <button role="menuitem" disabled={disabled} className={danger ? 'danger' : undefined} onClick={() => onSelect(index)}>
          <span className="dropdown-item-content">{Icon ? <Icon size={16}/> : <span className={`iconfont icon-${iconName}`}/>}<span>{label}</span></span>
        </button>
      </Fragment>;
    })}
  </div>;
}
