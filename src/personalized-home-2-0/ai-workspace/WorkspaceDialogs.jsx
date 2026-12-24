import { useId, useLayoutEffect, useRef } from 'react';
import { CreditCard, X } from '../icons';
import UsageRecordsDialog from './UsageRecordsDialog';

export function Modal({ title, children, onClose, wide = false }) {
  const ref = useRef(null);
  const previousFocus = useRef(typeof document === 'undefined' ? null : document.activeElement);
  useLayoutEffect(() => {
    const node = ref.current;
    node?.showModal();
    node?.querySelector('[data-aiw-autofocus]')?.focus({ preventScroll: true });
    return () => {
      if (node?.open) node.close();
      requestAnimationFrame(() => {
        const target = previousFocus.current;
        // Do not steal focus if an action opened another page or dialog.
        if (node?.open || !target?.isConnected || target.closest('[inert]') || !target.getClientRects().length) return;
        if (document.activeElement === document.body || document.activeElement === target || node?.contains(document.activeElement)) target.focus?.({ preventScroll: true });
      });
    };
  }, []);
  return <dialog ref={ref} aria-label={title} className={`aiw-content-dialog ${wide ? 'aiw-dialog-wide' : ''}`} onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }} onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }} onClick={event => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose(); } }}>
    <div className="aiw-dialog-heading"><h2>{title}</h2><button className="aiw-content-icon-button" aria-label="关闭对话框" onClick={onClose}><X size={18} /></button></div>{children}
  </dialog>;
}

export function PlanDialog({ plans, onClose }) {
  return plans === 'records' ? <UsageRecordsDialog onClose={onClose}/>
    : plans === 'coupons' ? <Modal title="购买重置券" onClose={onClose}><div className="aiw-detail-body"><p>使用重置券，可立即开启新的用量周期。</p><p className="aiw-form-note">当前为界面演示，不会生成订单或扣费。</p></div></Modal>
    : <Modal title="会员计划" onClose={onClose}><div className="aiw-detail-body"><p className="aiw-form-note">用于比较框架的权益示例，不会产生订单或扣费。</p><div className="aiw-plan-options">{[['标准版', '日常提问与轻量探索'], ['专业版', '更多用量，支持深度工作'], ['进阶版', '高频协作与复杂任务']].map(([title, text]) => <article key={title}><CreditCard size={18}/><h3>{title}</h3><p>{text}</p>{title === '专业版' && <span className="aiw-status">当前示例计划</span>}</article>)}</div></div></Modal>;
}

export function ConnectorDialog({ item, added, icon, onToggle, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const node = dialogRef.current;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={dialogRef} className="aiws-connector-dialog" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose(); }}>
      <div className="aiws-connector-dialog-heading">{icon}<h2 id={titleId}>{item.title}</h2><button type="button" className="aiwp-icon-button" aria-label="关闭连接器详情" onClick={() => onClose()}><X size={16}/></button></div>
      <p>{item.description}</p><h3>功能预览</h3><ul>{item.capabilities.map(text => <li key={text}>{text}</li>)}</ul>
      <p className="aiws-connector-note">添加后保存在“我的”中。此演示不会连接或读取你的 {item.title} 账户。</p>
      <button type="button" className="aiwp-primary" onClick={onToggle}>{added ? '从我的移除' : '添加到我的'}</button>
    </dialog>;
}
