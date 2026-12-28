import { useLayoutEffect, useRef, useState } from 'react';
import styles from './AgentFeedbackCard.module.css';
import copy from './agent-feedback-zh.json';

const stopTags = ["stoppedTooSlow", "stoppedWrongWay"];
const errorTags = ["stoppedWithError", "stuckOrLooping"];
const remainingTags = ["fileUnreadable", "other"];
const outcomeOptions = [
  {
    key: "goal_achieved", rating: 5,
    expression: styles.happy,
    eye: <path d="M8.2 13.6C8.5 9.4 12.7 9.4 13 13.6" strokeWidth="2.65" />,
    mouth: "M11.6 18.7C13.3 22.8 18.7 22.8 20.4 18.7",
    tags: ["exceededExpectations", "accurateResult", "fast", "savedTime", "aBitSlow", "other"],
  },
  {
    key: "done_not_good", rating: 4,
    expression: styles.smiling,
    eye: <path d="M10.7 11.8v2.4" strokeWidth="3.1" />,
    mouth: "M12.6 19.1Q16 22 19.4 19.1",
    tags: ["qualityNotGoodEnough", "tooShallow", "layoutLooksOff", "wrongTone", "poorVisuals", "factualError", "other"],
  },
  {
    key: "partly_done", rating: 3,
    expression: styles.neutral,
    eye: <path d="M8.15 12.4Q8.15 11.95 8.6 11.95H13Q13.45 11.95 13.45 12.4V13A2.65 2.65 0 0 1 8.15 13Z" stroke="none" fill="currentColor" />,
    mouth: "M13.2 20H18.8",
    tags: ["stoppedPartway", "missingContent", "skippedRequirement", "wrongFileFormat", "other"],
  },
  {
    key: "nothing_usable", rating: 2,
    expression: styles.worried,
    eye: <>
      <path d="M7.9 11.5Q10.8 11.4 12.6 9.2" strokeWidth="2.05" />
      <circle cx="11" cy="14.9" r="1.62" stroke="none" fill="currentColor" />
    </>,
    mouth: "M13.2 21.4Q16 19 18.8 21.4",
    tags: ["noResult", "fileUnusable", "refusedOrCantDo", "completelyOffTarget", "other"],
  },
  {
    key: "not_finished", rating: 1,
    expression: styles.upset,
    eye: <path d="M8.2 10.9Q10.4 13.4 13 13.7Q10.5 14 8.2 15.5" strokeWidth="2.6" />,
    mouth: "M12.1 22Q16 16.6 19.9 22",
    tags: [...errorTags, ...stopTags, ...remainingTags],
  },
];

function OutcomeFace({ option }) {
  return (
    <svg viewBox="1 1 30 30" className={styles.face} aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="var(--face-fill)" />
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <g className={styles.eyes}>
          <g className={styles.eye}>{option.eye}</g>
          <g transform="translate(32 0) scale(-1 1)">{option.eye}</g>
        </g>
        <path className={styles.mouth} d={option.mouth} strokeWidth="2.3" />
      </g>
    </svg>
  );
}

export default function AgentFeedbackCard({messageId, sidebar, submitted, onSubmitted}) {
  const key='tabbit.demo.feedback.'+messageId;
  const [sent,setSent]=useState(()=>{
    try { return sessionStorage.getItem(key)==='submitted'; } catch { return false; }
  });
  const [option,setOption]=useState(null);
  const [collapsed,setCollapsed]=useState(false);
  const [tags,setTags]=useState([]);
  const [text,setText]=useState('');
  const [allow,setAllow]=useState(true);
  const form=useRef(null);
  const selected=collapsed?null:option;
  const achieved=selected?.rating===5;
  const placeholder=achieved?copy.goalPlaceholder:copy.descriptionPlaceholder;
  useLayoutEffect(()=>{
    if (!selected) return;
    const card = form.current;
    const viewport = card.closest('.aiw-conversation-scroll');
    const target = card.offsetHeight > viewport.clientHeight ? card.querySelector('.' + styles.fields) : card;
    target.scrollIntoView({block:'nearest'});
  },[selected]);
  function submit(event){
    event.preventDefault();
    if(!selected) return;
    // Only remember dismissal in this demo tab. Never send the conversation or free text.
    try { sessionStorage.setItem(key,'submitted'); } catch { /* in-memory only */ }
    setText('');
    setSent(true);
    onSubmitted?.();
  }
  if(sent || submitted) return <div role="status" className={styles.thanks}>{copy.thankYou}</div>;
  return <form className={sidebar ? styles.main+' '+styles.sidebar : styles.main} ref={form} onSubmit={submit} aria-label="任务反馈">
    <h3 className={styles.title}>{copy.title}</h3>
    <div className={styles.ratings} role="group" aria-label={copy.title}>
      {outcomeOptions.map(item=>{
        const label=copy.outcomes[item.key];
        return <button key={item.key} type="button" aria-pressed={selected===item} aria-expanded={selected===item}
          className={styles.outcome+' '+item.expression} title={label.description} onClick={()=>{
            if(item===option) setCollapsed(!collapsed);
            else {setOption(item);setTags([]);setCollapsed(false);}
          }}>
          <OutcomeFace option={item}/>
          <span className={styles.shortTitle}>{label.shortTitle}</span>
          <span className={styles.details}>{label.title}<small>{label.description}</small></span>
        </button>;
      })}
    </div>
    {selected && <div className={styles.fields}>
      {achieved && <p className={styles.hint}>{copy.goalHint}</p>}
      <div><p>{copy.issueTitle}</p>
        <div className={styles.tags}>{selected.tags.map(tag=>
          <button type="button" key={tag} aria-pressed={tags.includes(tag)}
            onClick={()=>setTags(previous=>previous.includes(tag)?previous.filter(value=>value!==tag):[...previous,tag])}>{copy.tags[tag]}</button>
        )}</div>
      </div>
      <textarea aria-label={placeholder} placeholder={placeholder} maxLength={5000} value={text} onChange={event=>setText(event.target.value)}/>
      <div className={styles.footer}>
        {!achieved && <label><input type="checkbox" checked={allow} onChange={event=>setAllow(event.target.checked)}/>{copy.allowDataUsage}</label>}
        <button type="submit">{copy.submit}</button>
      </div>
    </div>}
  </form>;
}
