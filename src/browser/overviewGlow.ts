// Only the light field is distorted. The preview and the fine dot grid stay fixed.
const fragment = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float time, seed, dark, pixelRatio;
out vec4 color;

float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
}
void main() {
  vec2 p = gl_FragCoord.xy / pixelRatio;
  vec2 q = abs(p-size*.5) - (size*.5-20.0);
  float depth = 20.0 - length(max(q,0.0)) - min(max(q.x,q.y),0.0);
  float reach = min(72.0,size.y*.36);
  if (depth > reach) { color = vec4(0); return; }

  // Broad, slowly bending patches keep the rim continuous across card sizes.
  vec2 uv = p / clamp(size.x * .42, 120.0, 200.0) + vec2(seed,seed*.37);
  // Carry the highlights and their colour together while the shape evolves slowly.
  vec2 current = uv - vec2(.32,-.22) * time;
  vec2 warp = vec2(noise(uv + time*.09), noise(uv.yx*1.1 - time*.12 + 11.0))-.5;
  vec2 flow = current + warp*.40;
  float density = smoothstep(.14,.86,noise(flow*1.16));
  // Protect the browser chrome at the top of the preview.
  float top = smoothstep(.72, 1.0, p.y / size.y);
  float width = mix(12.0,reach*.54,density) * (1.0 - .48*top);
  float d = depth / width;
  float light = exp(-d*d*1.45) * (.34 + .66*density);
  light += .16 * exp(-depth/3.0);
  light *= (1.0 - .68*top) * (1.0 - smoothstep(.68,1.0,depth/reach));

  float hue = noise(flow*.93 + 35.0);
  vec3 blue = mix(vec3(.10,.52,1.),vec3(.18,.60,1.),dark);
  vec3 tint = mix(vec3(.40,.45,1.),blue,smoothstep(.02,.24,hue));
  tint = mix(tint,vec3(.30,.90,1.),smoothstep(.35,.84,hue));
  float dotDist = length(mod(p,4.0)-2.0);
  float grain = 1.0-smoothstep(.39,.78,dotDist);
  float dots = grain*smoothstep(.28,.75,light);
  tint = mix(tint, vec3(.88,.99,1.),dots*mix(.44,.32,dark));
  float alpha = min(.92,light*.53+dots*.10);
  color = vec4(tint*alpha,alpha);
}`;

function createGlow(host: HTMLElement, id: number) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {depth:false, antialias:false, alpha:true});
  if (!gl) return;
  const program = gl.createProgram()!;
  function release() {
    gl!.deleteProgram(program);
    gl!.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
    delete host.dataset.glow;
  }
  for (const [type, source] of [
    [gl.VERTEX_SHADER, `#version 300 es
      void main() {
        vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
        gl_Position = vec4(p*2.0-1.0,0.0,1.0);
      }`],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    console.warn('Overview glow unavailable',gl.getProgramInfoLog(program));
    release();
    return;
  }
  gl.useProgram(program);
  const loc = (name:string) => gl.getUniformLocation(program,name);
  const time = loc('time');
  gl.uniform1f(loc('seed'),id * 13.17);
  gl.uniform1f(loc('dark'),host.dataset.mode === 'dark' ? 1 : 0);
  canvas.className = 'overview-glow';
  host.append(canvas);
  const resize = new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio,2);
    canvas.width = Math.round(host.clientWidth*ratio);
    canvas.height = Math.round(host.clientHeight*ratio);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(loc('size'),host.clientWidth,host.clientHeight);
    gl.uniform1f(loc('pixelRatio'),ratio);
  });
  resize.observe(host);
  let request = 0, last = -Infinity;
  const draw = (now:number) => {
    if (gl.isContextLost()) { delete host.dataset.glow; return; }
    if (now-last >= 32) {
      gl.uniform1f(time,now/1000);
      gl.drawArrays(gl.TRIANGLES,0,3);
      if (!host.hasAttribute('data-glow')) host.dataset.glow = '';
      last = now;
    }
    request = requestAnimationFrame(draw);
  };
  request = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(request);
    resize.disconnect();
    release();
  };
}

export function observeOverviewGlow(panel: HTMLDialogElement) {
  const active = new Map<HTMLElement, () => void>();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const host = entry.target as HTMLElement;
      if (!entry.isIntersecting || motion.matches) {
        active.get(host)?.();
        active.delete(host);
      } else if (!active.has(host)) {
        const stop = createGlow(host,Number(host.parentElement?.dataset.id));
        if (stop) active.set(host,stop);
      }
    }
  },{root:panel});
  const clear = () => {
    observer.disconnect();
    active.forEach(stop=>stop());
    active.clear();
  };
  const sync = () => {
    clear();
    if (!motion.matches) panel.querySelectorAll('.overview-image.is-running').forEach(host=>observer.observe(host));
  };
  sync();
  motion.addEventListener('change',sync);
  return () => { motion.removeEventListener('change',sync); clear(); };
}
