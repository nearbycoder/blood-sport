// Blood that covers the glass: the loading screen, the cut between screens and the knockout.
// The surface is a row of springs, so pours and jolts make real waves; a shader makes it wet.
const N = 72, DRIPS = 26
const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`
const FS = `#version 300 es
precision highp float;
uniform vec2 res; uniform float time,level,flip; uniform float h[${N}]; uniform vec4 drip[${DRIPS}]; uniform vec4 pour[4]; uniform vec3 lit,mid,low;
out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=.5; } return s; }
float smin(float a,float b,float k){ float x=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,x)-k*x*(1.-x); }
float top(float x){ float f=clamp(x,0.,.9999)*float(${N}-1); int i=int(f); float t=fract(f); t=t*t*(3.-2.*t); return level+mix(h[i],h[min(i+1,${N}-1)],t); }
// Signed distance to the blood, in screen heights; y runs up from the edge the blood comes from.
float map(vec2 p,float ar){
  float d=p.y-top(p.x/ar); d*=.8;
  for(int i=0;i<${DRIPS};i++){ vec4 q=drip[i]; float dx=abs(p.x-q.x*ar); if(dx>.09) continue;
    // Coming down it is one curtain with leads; draining away it is loose beads, each with a tail.
    float up=q.y; float base=flip>.5?level-.03:max(level-.03,up-q.w); if(up<base+.004) continue;
    float t=clamp((p.y-base)/(up-base),0.,1.);
    // Falling blood ends in a heavy bead; blood left behind thins to a thread.
    float r=flip>.5?q.z*(.62+.5*smoothstep(.75,1.,t)):q.z*mix(1.25,.16,smoothstep(0.,.9,t));
    float y=clamp(p.y,base,up); d=smin(d,length(vec2(dx,p.y-y))-r,.022); }
  for(int i=0;i<4;i++){ vec4 q=pour[i]; if(q.y<=0.) continue; float x=q.x*ar+sin(p.y*9.+time*5.+q.x*30.)*.004+sin(p.y*23.-time*11.)*.0015;
    float r=q.y*(.75+.25*sin(p.y*14.+time*16.+q.x*9.)*.5)+.018*exp(-max(p.y-level,0.)*26.);
    float cut=q.z-p.y; d=smin(d,max(abs(p.x-x)-r,cut),.03); }
  return d; }
void main(){
  vec2 uv=gl_FragCoord.xy/res; if(flip>.5) uv.y=1.-uv.y; float ar=res.x/res.y; vec2 p=vec2(uv.x*ar,uv.y); float e=1.5/res.y;
  float d=map(p,ar); if(d>.012){ o=vec4(0); return; }
  float a=smoothstep(e,-e,d);
  // Rounded edge, then slow folds under the surface.
  float b=.004; vec2 g=vec2(map(p+vec2(b,0),ar)-map(p-vec2(b,0),ar),map(p+vec2(0,b),ar)-map(p-vec2(0,b),ar))/(2.*b);
  float bank=exp(min(d,0.)*46.); float deep=clamp(-d*1.5,0.,1.);
  vec2 q=p*vec2(2.1,2.7)+vec2(time*.05,-time*.10); vec2 w=vec2(fbm(q+time*.08),fbm(q+5.2-time*.06));
  float f=fbm(q+w*2.3), fx=fbm(q+w*2.3+vec2(.05,0)), fy=fbm(q+w*2.3+vec2(0,.05));
  vec3 n=normalize(vec3(g*bank*1.5+vec2(f-fx,f-fy)*7.,1.));
  if(flip>.5) n.y=-n.y;
  vec3 c=mix(mid,low,deep*.72); c=mix(c,lit,smoothstep(.42,.75,f)*.28*(1.-deep*.5));
  c*=.86+.3*n.y; 
  vec3 l=normalize(vec3(-.45,.62,.70)); float s=max(dot(n,normalize(l+vec3(0,0,1))),0.);
  c+=vec3(1.,.93,.86)*(pow(s,150.)*.85+pow(max(dot(n,normalize(vec3(.6,.5,.75)+vec3(0,0,1))),0.),220.)*.5);
  c+=lit*bank*.34; c*=1.-.3*smoothstep(.35,1.,1.-abs(n.z))*.6;
  // Bubbles climbing.
  for(int i=0;i<2;i++){ float k=float(i); vec2 u=p*(9.+k*6.)-vec2(0,time*(.9+k*.5)); u.y+=hash(vec2(floor(u.x),k))*9.; vec2 id=floor(u); float r=hash(id+k*17.); if(r>.86){ vec2 z=fract(u)-.5-(vec2(hash(id+3.1),hash(id+8.7))-.5)*.3; z.x+=sin(time*3.+r*40.)*.12; float m=length(z), rr=.10+.16*fract(r*31.); float ring=smoothstep(.045,.0,abs(m-rr)); c+=lit*(ring*.32+smoothstep(.05,.0,length(z-vec2(-.06,.07)))*.7)*smoothstep(.0,.06,-d-.02); } }
  o=vec4(c,1)*a; }`
export const FLOOD = { blood: [[0.95, 0.16, 0.16], [0.74, 0.045, 0.075], [0.36, 0.012, 0.035]], fire: [[1, 0.78, 0.2], [0.97, 0.4, 0.04], [0.66, 0.09, 0.02]], frost: [[0.95, 0.99, 1], [0.55, 0.8, 0.93], [0.2, 0.45, 0.7]], acid: [[0.93, 1, 0.4], [0.66, 0.8, 0.07], [0.3, 0.42, 0.02]] }
FLOOD.volt = FLOOD.blood
FLOOD.gold = [[1, 0.93, 0.62], [0.9, 0.62, 0.09], [0.56, 0.29, 0.02]]

export class Flood {
  constructor(canvas) {
    this.canvas = canvas
    this.level = 0; this.flip = 0; this.colour = FLOOD.blood.map((c) => [...c]); this.goal = FLOOD.blood; this.time = 0
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.h = new Float32Array(N); this.v = new Float32Array(N)
    this.drip = new Float32Array(DRIPS * 4); this.pours = new Float32Array(16); this.slack = []
    for (let i = 0; i < DRIPS; i++) {
      this.drip[i * 4] = (i + 0.15 + Math.random() * 0.7) / DRIPS; this.drip[i * 4 + 2] = 0.005 + Math.random() ** 2 * 0.015; this.drip[i * 4 + 3] = 0.05 + Math.random() * 0.2
      this.slack.push({ speed: 0.25 + Math.random() * 0.75, lead: 0.05 + Math.random() ** 2 * 0.34, stick: Math.random() })
    }
    this.move = null; this.shown = false
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false })
    if (!gl) return
    const id = gl.createProgram()
    for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); gl.attachShader(id, s) }
    gl.linkProgram(id); gl.useProgram(id)
    this.at = Object.fromEntries(['res', 'time', 'level', 'flip', 'h', 'drip', 'pour', 'lit', 'mid', 'low'].map((k) => [k, gl.getUniformLocation(id, k)]))
    gl.bindVertexArray(gl.createVertexArray())
  }

  // Head for `level` (1 covers everything) over about `secs`. Resolves on arrival.
  to(level, secs = 0.6, { flip = this.flip, colour } = {}) {
    if (colour) this.goal = FLOOD[colour]
    if (this.calm) secs = 0.01
    if (flip !== this.flip && this.level >= 1) this.flip = flip
    else if (flip !== this.flip) { this.flip = flip; this.level = Math.min(this.level, 0); for (let i = 0; i < DRIPS; i++) this.drip[i * 4 + 1] = -0.2 }
    this.move?.done()
    return new Promise((done) => { this.move = { from: this.level, to: level, secs, t: 0, done } })
  }
  // Streams falling in from above: [[x, width], ...].
  pour(list) { this.pours.fill(0); this.falls = list.map(() => 1.05); list.forEach(([x, w], i) => { this.pours[i * 4] = x; this.pours[i * 4 + 1] = w; this.pours[i * 4 + 2] = 1.05 }) }
  jolt(x, force) { const i = Math.max(1, Math.min(N - 2, Math.round(x * (N - 1)))); this.v[i] += force; this.v[i - 1] += force * 0.6; this.v[i + 1] += force * 0.6 }
  // In front of the page, or behind the menus.
  front(on) { this.canvas.style.zIndex = on ? 40 : 5 }
  run() { let then = 0; const f = (now) => { requestAnimationFrame(f); this.tick((now - (then || now)) / 1000); then = now; this.each?.() }; requestAnimationFrame(f) }
  // Height of the surface at x, 0 to 1 from the edge it rose from.
  surface(x) { return this.level + this.h[Math.round(Math.max(0, Math.min(x, 1)) * (N - 1))] }

  tick(dt) {
    dt = Math.min(dt, 0.05); this.time += dt
    for (let i = 0; i < 9; i++) { const c = this.colour[i / 3 | 0]; c[i % 3] += (this.goal[i / 3 | 0][i % 3] - c[i % 3]) * Math.min(1, dt * 6) }
    const m = this.move, was = this.level
    if (m) {
      m.t += dt / m.secs
      const u = Math.min(m.t, 1), k = u * u * (3 - 2 * u)
      // Overshoot the edges so waves never show a gap when it is full, or a puddle when it is empty.
      const goal = m.to >= 1 ? 1.12 : m.to <= 0 ? -0.1 : m.to
      this.level = m.from + (goal - m.from) * k
      if (u >= 1) { this.move = null; m.done() }
    }
    const rate = (this.level - was) / Math.max(dt, 0.001)
    for (let i = 0; i < 16; i += 4) if (this.pours[i + 1] > 0) {
      this.pours[i + 2] = Math.max(this.pours[i + 2] - dt * 2.6, -0.2)
      if (this.pours[i + 2] < this.level) this.jolt(this.pours[i], (Math.random() - 0.62) * 0.35)
    }
    const { h, v } = this
    for (let s = 0; s < 3; s++) {
      const d = dt / 3
      for (let i = 0; i < N; i++) { const l = h[Math.max(i - 1, 0)], r = h[Math.min(i + 1, N - 1)]; v[i] += ((l + r - 2 * h[i]) * 900 - h[i] * 26 - v[i] * 1.5) * d }
      for (let i = 0; i < N; i++) h[i] = Math.max(-0.12, Math.min(0.12, h[i] + v[i] * d))
    }
    if (Math.abs(rate) > 0.05) this.jolt(Math.random(), (Math.random() - 0.5) * Math.min(Math.abs(rate), 2) * 0.16)
    if (this.level > 0) this.jolt((this.time * 0.13) % 1, Math.sin(this.time * 5) * 0.006)
    for (let i = 0; i < DRIPS; i++) {
      const o = i * 4 + 1, k = this.slack[i]
      if (this.flip) { const want = this.level > 0 && this.level < 1.1 ? this.level + k.lead : this.level; this.drip[o] += (want - this.drip[o]) * Math.min(1, dt * 7 * k.speed + 0.02) }
      // Beads hang on the glass for a moment, then let go one after another.
      else if (this.level >= this.drip[o]) { this.drip[o] = this.level; k.hold = k.stick * 0.5; k.fall = 0.1 }
      else if (rate < -0.2 && k.stick > 0.62) this.drip[o] = Math.max(this.level, this.drip[o] - dt * 5)
      else if ((k.hold -= dt) < 0) { k.fall += dt * (1 + k.speed * 2); this.drip[o] -= k.fall * dt }
    }
    this.draw()
  }

  draw() {
    const gl = this.gl, wet = this.level > -0.09 || this.pours[1] > 0 || this.drip.some((d, i) => i % 4 === 1 && d > -0.05)
    if (!gl) { this.canvas.style.background = `linear-gradient(0deg,#a80f1a ${this.level * 100}%,transparent 0)`; return }
    if (!wet) { if (this.shown) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.shown = false; this.canvas.style.visibility = 'hidden' } return }
    if (!this.shown) { this.shown = true; this.canvas.style.visibility = 'visible' }
    // Soft shapes do not need every pixel.
    const k = Math.min(devicePixelRatio || 1, 1.5) * Math.min(1, 1700 / innerWidth), w = Math.round(innerWidth * k), hh = Math.round(innerHeight * k)
    if (this.canvas.width !== w || this.canvas.height !== hh) { this.canvas.width = w; this.canvas.height = hh }
    gl.viewport(0, 0, w, hh)
    const a = this.at, [lit, mid, low] = this.colour
    gl.uniform2f(a.res, w, hh); gl.uniform1f(a.time, this.time); gl.uniform1f(a.level, this.level); gl.uniform1f(a.flip, this.flip)
    gl.uniform1fv(a.h, this.h); gl.uniform4fv(a.drip, this.drip); gl.uniform4fv(a.pour, this.pours)
    gl.uniform3fv(a.lit, lit); gl.uniform3fv(a.mid, mid); gl.uniform3fv(a.low, low)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
