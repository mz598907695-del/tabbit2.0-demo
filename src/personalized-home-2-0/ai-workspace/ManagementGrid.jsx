import './management-grid.css';

export default function ManagementGrid({items, renderName, renderMeta, renderStatus, renderAction, onOpen}) {
  return <div className="aiw-management-grid">{items.map(item=>
    <article key={item.id} onClick={event=>{
      if(!event.target.closest('button,a,[role="menu"],dialog')) onOpen(item);
    }}>
      {renderName(item)}
      <div className="aiw-management-meta">{renderMeta(item)}</div>
      <div className="aiw-management-actions">{renderStatus(item)}{renderAction(item)}</div>
    </article>
  )}</div>;
}
