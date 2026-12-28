import {Fragment} from 'react';
import './management-list.css';

export default function ManagementList({page, label, columns, items, cells, onOpen}) {
  return <div role="table" aria-label={label} className="aiw-management-list" data-page={page}>
    <div role="row" className="aiwm-heading">
      {columns.map(title=><span role="columnheader" key={title}>{title}</span>)}
    </div>
    {items.map((item,index)=><Fragment key={item.id}>
      <div role="row" className="aiwm-row" onClick={event=>{
        if (!event.target.closest('button,a,input')) onOpen(item);
      }}>
        {cells(item).map((cell,i)=><div role="cell" key={columns[i]}>{cell}</div>)}
      </div>
      {index<items.length-1 && <div className="aiwm-divider" aria-hidden="true"/>}
    </Fragment>)}
  </div>;
}
