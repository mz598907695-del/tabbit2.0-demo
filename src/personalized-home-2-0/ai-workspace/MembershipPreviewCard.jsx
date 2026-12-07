import {useEffect,useState} from 'react';
import {Zap} from 'lucide-react';
import {spaceColors} from '../../spaceColors';
import presets from './membership-preview-presets.json';
import {useMembershipCardMotion} from './useMembershipCardMotion';
import MembershipStarfield from './MembershipStarfield';
import './membership-preview.css';

export const MEMBERSHIP_TIERS=[['free','免费版'],['standard','标准版'],['pro','Pro'],['max','MAX'],['ultra','Ultra']];
const descriptions={free:'升级 Pro，解锁更强模型和更多用量',standard:'标准方案，包含基础会员用量与会员能力',pro:'更强模型、无限 Tab 补全等专业能力',max:'更充裕的用量与完整生产力功能',ultra:'为高频深度使用提供最高用量额度'};
const surfaces={free:{light:'#f5f5f5',dark:'#383838'},standard:{light:'color-mix(in srgb,var(--tab-theme-color) 20%,transparent)',dark:'color-mix(in srgb,var(--tab-theme-color) 20%,transparent)'},pro:{light:'#130a43',dark:'#130a43'},max:{light:'#060d6a',dark:'#060d6a'},ultra:{light:'#240f8a',dark:'#240f8a'}};
export function membershipMaterial(tier,mode,defaultTheme=false){
  const premium=['pro','max','ultra'].includes(tier);
  const material={surfaceColor:surfaces[tier][mode],gradientEnd:['max','ultra'].includes(tier)?'#000000':undefined,gradientAngle:145,gradientMidpoint:50,highlight:'#fff',rimWidth:8,rimSpeed:100,rimGlowIntensity:62,rimGlowDepth:42,rimGlowBlur:6,trackOpacity:mode==='dark'?7:5,border:0,shadow:premium?100:0,topHighlight:0,tilt:8,perspective:1050,lift:5,starBrightness:91,starCount:72,starSpeed:164,starTrail:36,...(premium?{progressFill:'#fff',progressTrack:'#fff',trackOpacity:7}:{}),...presets[`membership-card-lab.material.v2.${tier}.${mode}`],...presets[`membership-card-lab.material.v2.effects.${mode}`],...presets[`membership-card-lab.material.v2.rim-palette.${tier}`]};
  if(tier==='standard')material.surfaceColor=defaultTheme ? `color-mix(in srgb,${spaceColors[1].color} 20%,transparent)` : surfaces.standard[mode];
  return material;
}
function materialStyle(p){return {
  '--membership-surface':p.surfaceColor,'--membership-surface-light':p.surfaceColor,'--membership-surface-dark':p.surfaceColor,
  '--membership-gradient-end':p.gradientEnd,'--membership-gradient-angle':`${p.gradientAngle}deg`,'--membership-gradient-midpoint':`${p.gradientMidpoint}%`,
  '--membership-edge-color':p.highlight,'--membership-rim-light-color':p.rimLightColor||'#fff','--membership-rim-light-color-2':p.rimLightColor2,'--membership-rim-light-color-3':p.rimLightColor3,
  '--membership-rim-band-width':`${p.rimWidth}deg`,'--membership-rim-duration':`${700/p.rimSpeed}s`,'--membership-rim-glow-intensity':p.rimGlowIntensity/100,'--membership-rim-glow-depth':`${p.rimGlowDepth}px`,'--membership-rim-glow-blur':`${p.rimGlowBlur}px`,
  '--membership-border-strength':p.border/100,'--membership-shadow-strength':p.shadow/100,'--membership-logo-color':p.logoColor,'--membership-progress-fill':p.progressFill,
  '--membership-progress-track':`color-mix(in srgb,${p.progressTrack||'#888'} ${p.trackOpacity}%,transparent)`,'--membership-top-highlight':`${p.topHighlight}%`,'--membership-tilt-scale':p.tilt/12,'--membership-perspective':`${p.perspective}px`,'--membership-lift':`${p.lift}px`,
};}
export default function MembershipPreviewCard({tier,onPlans,onPurchaseCoupons}){
  const readAppearance=()=>({mode:document.documentElement.dataset.mode==='dark'?'dark':'light',defaultTheme:document.documentElement.dataset.defaultTabIcon==='true'});
  const [{mode,defaultTheme},setAppearance]=useState(readAppearance);
  useEffect(()=>{const sync=()=>setAppearance(readAppearance());const observer=new MutationObserver(sync);observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-mode','data-default-tab-icon']});return()=>observer.disconnect();},[]);
  const frame=useMembershipCardMotion(true);
  const p=membershipMaterial(tier,mode,defaultTheme),premium=['pro','max','ultra'].includes(tier);
  return <div className="membership-preview mp-e" data-tier={tier} data-rim={premium?'':undefined} style={materialStyle(p)} ref={frame} aria-label={`${MEMBERSHIP_TIERS.find(([key])=>key===tier)[1]}会员卡片预览`}>
    <div className="mp-p">
      {tier==='ultra'&&<MembershipStarfield {...p}/>}
      <div className="mp-f"><div className="mp-x"><span className="mp-u" role="img" aria-label="Tabbit"/><h2 className="mp-w">{MEMBERSHIP_TIERS.find(([key])=>key===tier)[1]}</h2><div className="mp-y"><span>{descriptions[tier]}</span></div></div><div className="mp-m"><button type="button" className="mp-r" onClick={onPlans}><Zap size={16} aria-hidden="true"/>升级会员</button></div></div>
      <div className="mp-C"/><div className="mp-Y"><div className="mp-X"><h3 className="mp-q">本周剩余用量</h3><button type="button" className="mp-a" onClick={onPurchaseCoupons}><span>提前重置</span></button></div><div className="mp-A"><span className="mp-B">1天16小时后重置</span><strong className="mp-D">100.00%</strong></div></div><div className="mp-d" role="meter" aria-label="本周剩余用量" aria-valuenow={100} aria-valuemin={0} aria-valuemax={100}><div className="mp-l" style={{width:'100%'}}/></div>
    </div>{premium&&<span className="mp-n" aria-hidden="true"/>}
  </div>;
}
