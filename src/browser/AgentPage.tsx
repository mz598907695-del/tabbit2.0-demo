import { spaceIconByName } from '../spaceIcons';
import './agent-page.css';

export const agentTitles = ['春季新品发布计划', '渠道投放明细', '产品迭代看板', '增长概览'];
const cover = '/personalized-home-2-0/asset/wallpapers/official/wallpaper-26afb3f6-45b8-40f5-bbb1-ce6a843fe6a2.webp';
const palette = ['#21ae91','#6584f6','#f9ae58','#b183ef','#ec798d','#71c6e0'];

function DocumentPage() {
  const stages = ['确定产品定位与发布主张','录制多空间协同演示','发布产品故事与体验邀请','收集首周反馈，完成复盘'];
  return <article className="ap-document">
    <img className="ap-cover" src={cover} alt=""/>
    <section>
      <img className="ap-mark" src={spaceIconByName['指南针']} alt=""/>
      <h1>{agentTitles[0]}</h1>
      <p>产品设计组　 ·　 3 月 12 日更新　 ·　 6 位协作者</p>
      <blockquote>让用户在一个窗口里，轻松跟进多个任务的进展。</blockquote>
      <h2>发布里程碑</h2>
      {stages.map((stage,i)=><div className="ap-stage" key={stage}>
        <span className={i<2?'done':''}>{i<2?'✓':''}</span>{stage}<time>03 / {8+i*4 < 10 ? '0' : ''}{8+i*4}</time>
      </div>)}
    </section>
  </article>;
}

const channels = ['自然搜索','小红书','微信视频号','品牌官网','海外社区','合作伙伴'];
const shares = [34,24,16,12,8,6];
const rates = [12,9,7,16,8,11];
const amounts = shares.map(share => share*1250);
const summary = [
  ['总访问量','125,000','+18.2%'],['新增注册','13,225','+9.7%'],['平均转化率','10.58%','+1.2%'],
];
function Channels() {
  return <main className="ap-channels">
    <div className="ap-heading"><h1>{agentTitles[1]}</h1><span>3 月 1 日 — 3 月 28 日</span></div>
    <div className="ap-breakdown">
      <div className="ap-ring"><div><b>6</b>投放渠道</div></div>
      <div className="ap-legend">{channels.map((label,i)=><div key={label}><i style={{background:palette[i]}}/>{label}<strong>{shares[i]}%</strong></div>)}</div>
      <div className="ap-totals">{summary.map(([label,value,change])=><section key={label}><small>{label}</small><b>{value}</b><em>{change}</em></section>)}</div>
    </div>
    <table><thead><tr>{['流量来源','访问量','注册人数','转化率','访问占比'].map(v=><th key={v}>{v}</th>)}</tr></thead>
      <tbody>{channels.map((v,i)=><tr key={v}>
        <td><span style={{background:palette[i]}}>{v[0]}</span>{v}</td>
        <td>{amounts[i].toLocaleString('en-US')}</td><td>{(amounts[i]*rates[i]/100).toLocaleString('en-US')}</td>
        <td>{rates[i]}%</td><td><div className="ap-track"><i style={{background:palette[i],width:shares[i]*2.5+'%'}}/></div>{shares[i]}%</td>
      </tr>)}</tbody>
    </table>
  </main>;
}

const columns = [
  {status:'待开始',icon:'积木',color:'#8971dc',cards:['组件库规范更新','移动端适配','快捷指令入口']},
  {status:'开发中',icon:'纸飞机',color:'#428cea',cards:['多空间任务切换','消息中心重构','标签组排序']},
  {status:'已完成',icon:'奖杯',color:'#e5a43c',cards:['新用户引导','个人资料页','邀请成员']},
];
function Board() {
  return <main className="ap-board">
    <div className="ap-heading"><h1>{agentTitles[2]}</h1><span>第 12 轮迭代　 ·　 03.09 – 03.22</span></div>
    <nav><b>▥　看板</b>☷　列表　　 ▤　时间线</nav>
    <div>{columns.map(({status,icon,color,cards},i)=><section key={status}>
      <h2><i style={{background:color}}/>{status}<small>3</small><span>＋</span></h2>
      {cards.map((name,j)=><article key={name}>
        {!j && <div className="ap-art" style={{backgroundColor:color}}><img src={spaceIconByName[icon]} alt=""/></div>}
        <small>PRD-{152+i*3+j}</small><h3>{name}</h3>
        <footer><span style={{color}}>{['设计','研发','体验'][(j+i)%3]}</span><small>03 / {12+i*2+j}</small>
          <b style={{background:palette[(i+j)%6]}}>{['林','何','徐','杨','陈'][i+j]}</b></footer>
      </article>)}
    </section>)}</div>
  </main>;
}

const trend = 'M0 178 C48 179 54 123 105 143 S174 174 218 123 S269 71 315 99 S373 142 423 103 S505 34 548 67 S607 135 675 83 S739 92 806 48 S872 9 914 27 S965 51 1000 12';
function Metrics() {
  return <main className="ap-metrics">
    <div className="ap-heading"><h1>{agentTitles[3]}</h1><span>过去 28 天　⌄</span></div>
    <section className="ap-graph">
      <small>活跃用户</small><div><b>84,206</b><em>↗ 18.6%</em></div>
      <svg viewBox="0 0 1000 212" preserveAspectRatio="none" aria-label="近四周活跃用户增长趋势">
        <defs><linearGradient id="ap-fill" x2="0" y2="1"><stop stopColor="#6985ff" stopOpacity=".55"/><stop offset="1" stopColor="#6985ff" stopOpacity=".02"/></linearGradient></defs>
        {[34,88,142,196].map(y=><path key={y} d={`M0 ${y}H1000`} stroke="currentColor" opacity=".12" strokeDasharray="5 6"/>)}
        <path d={trend+' L1000 212 H0Z'} fill="url(#ap-fill)"/>
        <path d="M0 196 Q100 152 180 186 T360 156 T560 140 T750 116 T1000 100" fill="none" stroke="#41c7b8" strokeWidth="3" strokeDasharray="8 6"/>
        <path d={trend} fill="none" stroke="#6884ff" strokeWidth="4"/>
        <circle cx="806" cy="48" r="7" fill="#6884ff" stroke="white" strokeWidth="3"/>
      </svg>
      <footer>{['03/01','03/07','03/14','03/21','03/28'].map(date=><small key={date}>{date}</small>)}</footer>
    </section>
    <div className="ap-kpis">{['新增用户','次日留存','人均使用时长'].map((label,i)=><section key={label}>
      <small>{label}</small><h2>{['12,481','68.2%','24m 36s'][i]}</h2>
      <div>{[18,28,22,38,33,27,40,55,44,52,37,63,57,76,60,73,86,98].map((h,j)=><i key={j} style={{height:(i===1?100-h*.6:i===2?50+36*Math.sin(j*.85):h)+'%',background:palette[i]}}/>)}</div>
    </section>)}</div>
  </main>;
}

const pages=[DocumentPage,Channels,Board,Metrics];
export const agentPageCount=pages.length;

export default function AgentPage({index=0}:{index?:number}){
  const Page=pages[index];
  return <section className="agent-page" data-page={index}>
    <header><strong>Notion</strong><small> /　 {['发布文档','市场运营','产品设计','数据分析'][index]}</small>
      <span role="status"><i/>Agent 正在执行任务</span></header>
    <Page/>
  </section>;
}
