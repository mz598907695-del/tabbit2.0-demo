import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { readSpaceAppearance } from '../../src/personalized-home-2-0/themes/space-appearance-values.js';

function modules(host = {}) {
  const cache = new Map();
  const load = file => {
    if(cache.has(file)) return cache.get(file).exports;
    const module = {exports:{}};
    cache.set(file,module);
    if(file.endsWith('.json')) return module.exports=JSON.parse(readFileSync(file,'utf8'));
    const output = ts.transpileModule(readFileSync(file,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText;
    vm.runInNewContext(output,{...host,module,exports:module.exports,require:name=>load(resolve(dirname(file),name.endsWith('.json')?name:`${name}.ts`))},{filename:file});
    return module.exports;
  };
  return load;
}
function storage(initial={}) {
  const values=new Map(Object.entries(initial));
  return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
}

test('theme fill slider maps display endpoints and exact authored defaults',()=>{
  const api=modules()(resolve('src/themeFillPalette.ts'));
  assert.equal(api.sliderToFillOpacity(0),0);
  assert.equal(api.sliderToFillOpacity(100),100);
  assert.equal(api.fillOpacityToSlider(0),0);
  assert.equal(api.fillOpacityToSlider(100),100);
  for(const actual of [0,20,40,60,80,100]) {
    assert.equal(api.sliderToFillOpacity(actual),actual);
    assert.equal(api.fillOpacityToSlider(actual),actual);
    assert.ok(Math.abs(api.sliderToFillOpacity(api.fillOpacityToSlider(actual))-actual)<1e-10);
  }
});

test('fresh theme fill defaults reproduce the approved eight light and dark palettes',()=>{
  const api=modules({localStorage:storage(),window:{dispatchEvent:()=>{}},Event})(resolve('src/themeFillPalette.ts'));
  const palette=api.readFillPalette(storage());
  assert.equal(Object.keys(palette).length,8);
  for(const modes of Object.values(palette)) {
    assert.equal(modes.light.opacity,60);
    assert.equal(modes.dark.opacity,40);
  }
  api.updateFillStrength(100);
  assert.equal(api.resolveFillColor('#47b2ff','light',palette),'#3a88fe');
  assert.equal(api.resolveFillColor('#47b2ff','dark',palette),'#245cb0');
  assert.equal(api.resolveFillColor('#f2f7ff','dark',palette),'#404040');
});

test('a saved fill override preserves its opposite mode and all other theme defaults',()=>{
  const api=modules()(resolve('src/themeFillPalette.ts'));
  const palette=api.readFillPalette(storage({[api.THEME_FILL_PALETTE_KEY]:JSON.stringify({'蓝色':{light:{color:'#123456',opacity:55}}})}));
  assert.equal(palette['蓝色'].light.color,'#123456');
  assert.equal(palette['蓝色'].light.opacity,55);
  assert.equal(palette['蓝色'].dark.color,'#245cb0');
  assert.equal(palette['粉色'].light.color,'#f6a8ff');
  assert.equal(api.resolveFillOpacity('#47b2ff','dark',palette,0),20);
});

test('fill concentration blends toward mode neutrals without changing opacity or authored colors',()=>{
  const store=storage();
  const api=modules({localStorage:store,window:{dispatchEvent:()=>{}},Event})(resolve('src/themeFillPalette.ts'));
  const palette=api.readFillPalette(store);
  api.updateFillStrength(0);
  assert.equal(api.resolveFillColor('#47b2ff','light',palette),'#fafafa');
  assert.equal(api.resolveFillColor('#47b2ff','dark',palette),'#222122');
  api.updateFillStrength(100);
  assert.equal(api.resolveFillColor('#47b2ff','light',palette),'#3a88fe');
  assert.equal(api.resolveFillColor('#47b2ff','dark',palette),'#245cb0');
  api.updateFillStrength(50);
  assert.equal(api.resolveFillColor('#47b2ff','light',palette),'#9ac1fc');
  assert.equal(palette['蓝色'].light.color,'#3a88fe');
  assert.equal(api.resolveFillOpacity('#47b2ff','light',palette,0),20);
});

test('both controls remember global values across themes modes and reload including zero',()=>{
  const store=storage();
  const host={localStorage:store,window:{dispatchEvent:()=>{}},Event};
  const api=modules(host)(resolve('src/themeFillPalette.ts'));
  api.updateFillStrength(0);
  api.updateFillOpacity(65);
  const reloaded=modules(host)(resolve('src/themeFillPalette.ts'));
  const palette=reloaded.readFillPalette(store);
  assert.equal(reloaded.resolveFillStrength(),0);
  for(const color of ['#47b2ff','#ffbfe0']) {
    for(const mode of ['light','dark']) {
      assert.equal(reloaded.resolveFillOpacity(color,mode,palette,0),65);
      assert.equal(reloaded.resolveFillColor(color,mode,palette),mode==='light'?'#fafafa':'#222122');
    }
  }
  reloaded.updateFillStrength(37);
  reloaded.updateFillOpacity(0);
  const again=modules(host)(resolve('src/themeFillPalette.ts'));
  assert.equal(again.resolveFillStrength(),37);
  assert.equal(again.resolveFillOpacity('#47b2ff','dark',palette,40),0);
});

test('merged gradient uses full-opacity source-over colors at both endpoints',()=>{
  const api=modules()(resolve('src/themeFillPalette.ts'));
  assert.equal(api.computeMergedGradient('#3a88fe','light').top,'#d9e5f6');
  assert.equal(api.computeMergedGradient('#3a88fe','light').bottom,'#4d93fd');
  assert.equal(api.computeMergedGradient('#245cb0','dark').top,'#1d2e47');
  assert.equal(api.computeMergedGradient('#245cb0','dark').bottom,'#224f92');
  for(const modes of Object.values(api.DEFAULT_FILL_PALETTE)) {
    for(const mode of ['light','dark']) {
      const source=modes[mode].color;
      const stops=api.computeMergedGradient(source,mode);
      const alphas=mode==='light'?[.85,.1]:[.7,.2];
      for(const [index,name] of ['top','bottom'].entries()) {
        for(const offset of [1,3,5]) {
          const expected=Math.round((mode==='light'?245:26)*alphas[index]+parseInt(source.slice(offset,offset+2),16)*(1-alphas[index]));
          assert.equal(parseInt(stops[name].slice(offset,offset+2),16),expected);
        }
      }
    }
  }
});

test('single gradient preserves control memory and computes endpoints independently of opacity',()=>{
  const store=storage();
  const host={localStorage:store,window:{dispatchEvent:()=>{}},Event};
  const api=modules(host)(resolve('src/themeFillPalette.ts'));
  const palette=api.readFillPalette(store);
  api.updateFillStrength(100);
  api.updateFillOpacity(0);
  const stops=api.resolveMergedGradient('#47b2ff','light',palette);
  assert.equal(stops.top,'#d9e5f6');
  assert.equal(stops.bottom,'#4d93fd');
  api.updateFillOpacity(65);
  const again=modules(host)(resolve('src/themeFillPalette.ts'));
  assert.equal(again.resolveFillOpacity('#47b2ff','light',palette,0),65);
  api.updateFillStrength(0);
  assert.equal(api.resolveMergedGradient('#47b2ff','light',palette).top,'#fafafa');
  assert.equal(api.resolveMergedGradient('#47b2ff','dark',palette).bottom,'#222122');
});

test('fresh packages start in dark gray with the widget board hidden',()=>{
  const load=modules(),store=storage();
  load(resolve('src/demoDefaults.ts')).initializeDemoDefaults(store,true);
  const api=load(resolve('src/windowAppearance.ts'));
  assert.equal(api.readWindowAppearance(store),'dark');
  assert.equal(store.getItem('tabbit-color-window-appearance-v1:0'),'dark');
  assert.equal(store.getItem('tabbit-glass-theme:0'),'dark');
  assert.equal(JSON.parse(store.getItem('tabbit-glass-space:0')).color,'#f2f7ff');
  assert.equal(api.resolveWindowAppearance(api.readWindowAppearance(store),true),'dark');
  assert.equal(api.resolveWindowAppearance(api.readWindowAppearance(store),false),'dark');
  const preferences=JSON.parse(store.getItem('personalized-home-2-0-preferences'));
  const captured=JSON.parse(JSON.parse(readFileSync(resolve('src/demo-defaults.json'),'utf8')).storage['personalized-home-2-0-preferences']);
  assert.equal(load(resolve('src/themeSelection.ts')).resolveThemeSource(preferences.theme,preferences.themeSource),'color');
  assert.equal(preferences.shortcuts,false);
  assert.equal(preferences.sideBySide,true);
  assert.equal(JSON.parse(store.getItem('tabbit-window-fill-controls-v2:0')).opacity,0);
  assert.equal(preferences.theme,'dark');
  assert.equal(preferences.theme,captured.theme);
  assert.equal(preferences.appearance,captured.appearance);
});

test('new spaces start light at 20% opacity and 80% saturation even with dark or reused settings', () => {
  const store = storage({
    'tabbit-color-window-appearance-v1':'dark',
    'tabbit-window-fill-controls-v2':'{"opacity":75,"strength":5}',
    'tabbit-glass-theme-source:1':'gallery',
    'tabbit-glass-theme:1':'wallpaper-example',
    'tabbit-glass-theme-appearance:1':'dark',
    'tabbit-color-window-appearance-v1:1':'dark',
    'tabbit-window-fill-controls-v2:1':'{"opacity":0,"strength":0}',
  });
  const load = modules({localStorage:store});
  const { initializeNewSpaceTheme } = load(resolve('src/demoDefaults.ts'));
  const fill = load(resolve('src/themeFillPalette.ts'));
  for (const id of ['1','plan2-2']) {
    initializeNewSpaceTheme(store, id, '#47b2ff');
    assert.equal(readSpaceAppearance(store, id, true), 'light');
    assert.equal(store.getItem('tabbit-glass-theme-source:' + id), 'color');
    assert.equal(JSON.parse(store.getItem('tabbit-glass-space:' + id)).color, '#47b2ff');
    assert.equal(fill.readFillControls(id).opacity, 20);
    assert.equal(fill.resolveFillStrength(id), 80);
    assert.equal(fill.resolveWallpaperOpacity(id), 100);
    store.setItem('tabbit-glass-theme-source:' + id, 'gallery');
    store.setItem('tabbit-glass-theme-appearance:' + id, 'dark');
    assert.equal(readSpaceAppearance(store, id), 'dark');
  }
  assert.equal(readSpaceAppearance(store, '0'), 'dark');
  assert.equal(fill.readFillControls('0').opacity, 75);
  assert.equal(fill.resolveFillStrength('0'), 5);
});

test('launch preset covers both plans once, keeping unrelated preferences and later edits',()=>{
  const key='personalized-home-2-0-preferences';
  const fill='tabbit-window-fill-controls-v2:';
  const store=storage({
    [key]:JSON.stringify({sideBySide:false,shortcuts:true,theme:'old-wallpaper',themeSource:'gallery'}),
    'tabbit-agent-demo-plan':'2',
    'tabbit-first-space-preset-version':'1',
    'tabbit-demo-defaults-version':'previous',
    'tabbit-glass-theme-source:plan2-0':'gallery',
    'tabbit-color-window-appearance-v1:plan2-0':'light',
    'tabbit-glass-space:0':'{"color":"#47b2ff"}',
    [fill+'plan2-0']:JSON.stringify({opacity:80,wallpaperOpacity:46,strength:72}),
    [fill+'1']:'{"opacity":55}',
  });
  const initialize=modules()(resolve('src/demoDefaults.ts')).initializeDemoDefaults;
  initialize(store,true);
  const prefs=JSON.parse(store.getItem(key));
  assert.equal(prefs.sideBySide,true);
  assert.equal(prefs.shortcuts,true);
  assert.equal(prefs.themeSource,'color');
  assert.equal(prefs.appearance,'light');
  for(const id of ['0','plan2-0']) {
    assert.equal(store.getItem('tabbit-glass-theme-source:'+id),'color');
    assert.equal(JSON.parse(store.getItem('tabbit-glass-space:'+id)).color,'#f2f7ff');
    assert.equal(JSON.parse(store.getItem(fill+id)).opacity,0);
  }
  assert.deepEqual(JSON.parse(store.getItem(fill+'plan2-0')),{opacity:0,wallpaperOpacity:46,strength:72});
  assert.equal(store.getItem(fill+'1'),'{"opacity":55}');
  store.setItem(key,JSON.stringify({...prefs,sideBySide:false}));
  store.setItem(fill+'0','{"opacity":35}');
  store.setItem('tabbit-glass-theme-source:0','gallery');
  initialize(store,true);
  assert.equal(JSON.parse(store.getItem(key)).sideBySide,false);
  assert.equal(store.getItem(fill+'0'),'{"opacity":35}');
  assert.equal(store.getItem('tabbit-glass-theme-source:0'),'gallery');
});

test('packaged initialization preserves an existing explicit appearance',()=>{
  for(const mode of ['light','dark','system']) {
    const load=modules(),store=storage({'tabbit-window-appearance-v1':mode});
    load(resolve('src/demoDefaults.ts')).initializeDemoDefaults(store,true);
    assert.equal(load(resolve('src/windowAppearance.ts')).readWindowAppearance(store),mode);
  }
});

test('system changes update content tokens and the native callback with the same mode',()=>{
  const media=new EventTarget();media.matches=true;
  const document={documentElement:{dataset:{}}};
  const api=modules({document,window:{matchMedia:()=>media}})(resolve('src/windowAppearance.ts'));
  const native=[];
  const release=api.watchExistingTokenMode('system',mode=>{native.push(mode);assert.equal(document.documentElement.dataset.mode,mode);});
  assert.equal(document.documentElement.dataset.mode,'dark');
  media.matches=false;media.dispatchEvent(new Event('change'));
  assert.equal(document.documentElement.dataset.mode,'light');
  release();media.matches=true;media.dispatchEvent(new Event('change'));
  assert.deepEqual(native,['dark','light']);
});

test('single gradient starts at saturation 0 and opacity 20 despite legacy controls',()=>{
  const store=storage({'tabbit-window-fill-controls-v1':JSON.stringify({strength:100,opacity:0,renderMode:'layered'})});
  const api=modules({localStorage:store,window:{dispatchEvent:()=>{}},Event})(resolve('src/themeFillPalette.ts'));
  assert.equal(api.resolveFillStrength(),0);
  assert.equal(api.resolveFillOpacity('#47b2ff','light',api.readFillPalette(store),60),20);
  assert.equal(api.resolveFillOpacity('#47b2ff','dark',api.readFillPalette(store),40),20);
});

test('space fill adjustments preserve legacy values and other spaces across reload', () => {
  const store = storage();
  const host = {localStorage:store, window:{dispatchEvent:()=>{}}, Event};
  const api = modules(host)(resolve('src/themeFillPalette.ts'));
  api.updateFillStrength(62);
  api.updateFillOpacity(75);
  api.updateFillStrength(0, '0');
  api.updateFillOpacity(0, '1');
  const saved = modules(host)(resolve('src/themeFillPalette.ts'));
  assert.equal(saved.resolveFillStrength('0'), 0);
  assert.equal(saved.resolveFillStrength('1'), 62);
  assert.equal(saved.readFillControls('0').opacity, 75);
  assert.equal(saved.readFillControls('1').opacity, 0);
  assert.equal(saved.readFillControls('2').opacity, 75);
  const palette = saved.readFillPalette(store);
  assert.notDeepEqual(saved.resolveMergedGradient('#47b2ff','light',palette,'0'),
    saved.resolveMergedGradient('#47b2ff','light',palette,'1'));
});

test('wallpaper opacity is independent of frame controls and isolated by space and plan', () => {
  const store = storage();
  const host = { localStorage:store, window:{dispatchEvent:()=>{}}, Event };
  const api = modules(host)(resolve('src/themeFillPalette.ts'));
  api.updateFillStrength(30, '0');
  api.updateFillOpacity(45, '0');
  assert.equal(api.resolveWallpaperOpacity('0'), 100);
  api.updateWallpaperOpacity(0, '0');
  api.updateWallpaperOpacity(68, 'plan2-0');
  const saved = modules(host)(resolve('src/themeFillPalette.ts'));
  assert.equal(saved.resolveWallpaperOpacity('0'), 0);
  assert.equal(saved.resolveWallpaperOpacity('1'), 100);
  assert.equal(saved.resolveWallpaperOpacity('plan2-0'), 68);
  assert.equal(saved.readFillControls('0').opacity, 45);
  assert.equal(saved.resolveFillStrength('0'), 30);
});

test('workspace favicons use 50% black or white on gray, opaque on wallpapers and Web colors otherwise', () => {
  const { spaceColors, workspaceFaviconColor } = modules()(resolve('src/spaceColors.ts'));
  const pairs = [
    ['rgba(0, 0, 0, 0.5)', 'rgba(255, 255, 255, 0.5)'], ['#FF8928', '#FFD7B7CC'], ['#D9A200', '#FFECA6CC'],
    ['#55A536', '#B7EFC5CC'], ['#00A9B2', '#A6F0F4CC'], ['#0077D9', '#A6DAFFCC'],
    ['#A55FFF', '#DFC8FFCC'], ['#FB4B9D', '#FDBBDBCC'],
  ];
  spaceColors.forEach(({ tintColor }, index) => {
    for (const dark of [false, true]) {
      assert.equal(workspaceFaviconColor(tintColor.toUpperCase(), dark, false), pairs[index][Number(dark)]);
      assert.equal(workspaceFaviconColor(tintColor, dark, true), dark ? '#FFFFFF' : '#000000');
    }
  });
  assert.equal(workspaceFaviconColor('#447799', true, false), '#447799CC');
});
