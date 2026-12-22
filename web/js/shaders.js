// GLSL for the ring. Every pass works in world units: the canvas mat is 1280x720.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`
const LIB = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.; a*=.5; } return s; }
`

export const QUAD_VS = HEAD + `
out vec2 uv;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`

// ---- Liquid field: smooth the dye grid, then add airborne drops on top.

export const FIELD_FS = HEAD + `
in vec2 uv; out vec4 o;
uniform sampler2D dye;
vec4 w4(float t){ float a=1.-t; return vec4(a*a*a, 3.*t*t*t-6.*t*t+4., 3.*a*a*a-6.*a*a+4., t*t*t)/6.; }
void main(){
  vec2 p=vec2(uv.x,1.-uv.y)*vec2(640.,360.)-.5; ivec2 i=ivec2(floor(p)); vec2 f=p-vec2(i);
  vec4 wx=w4(f.x), wy=w4(f.y); vec4 s=vec4(0);
  for(int y=0;y<4;y++){ vec4 r=vec4(0);
    for(int x=0;x<4;x++) r+=texelFetch(dye,clamp(i+ivec2(x-1,y-1),ivec2(0),ivec2(639,359)),0)*wx[x];
    s+=r*wy[y]; }
  o=s;
}`

export const DROP_VS = HEAD + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b;
out vec2 q; flat out float kind; flat out float life;
void main(){
  vec2 c=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1);
  kind=b.x; life=b.y;
  bool wet = kind<2.5 || kind>9.5;
  vec2 v=b.zw; float s=length(v); vec2 d=s>1.?v/s:vec2(1,0);
  float st=clamp(s/500.,0.,1.);
  float r=a.w*(kind>9.5?1.5:2.1);
  vec2 l=vec2(c.x*(1.+st*(kind>9.5?.7:1.1)),c.y*(1.-st*.35))*r;
  vec2 w=a.xy+d*l.x+vec2(-d.y,d.x)*l.y; w.y-=a.z*.6;
  q=c;
  gl_Position = wet ? vec4(w.x/640.-1.,1.-w.y/360.,0,1) : vec4(9.);
}`
export const DROP_FS = HEAD + `
in vec2 q; flat in float kind; flat in float life; out vec4 o;
uniform vec3 mixIn;
void main(){
  float d=dot(q,q); if(d>1.) discard; float k=(1.-d)*(1.-d);
  if(kind<.5) o=vec4(k*.85,0,0,0);
  else if(kind<1.5) o=vec4(k*.15,k*.8,0,0);
  else if(kind<2.5) o=vec4(0,0,k*.8,0);
  else if(kind<10.5) o=vec4(k*.6,mixIn*k*.55)*(.25+.75*life);
  else o=vec4(k*.12,k*.6,0,0)*(.3+.7*life);
}`

// ---- Stain: what soaks into the canvas and never comes out.

export const STAIN_FS = HEAD + `
in vec2 uv; out vec4 o; uniform sampler2D field;
void main(){ vec4 d=texture(field,uv);
  o=vec4(smoothstep(.08,1.5,d.r)*.8, smoothstep(.12,1.2,d.g)*.7, 0., smoothstep(.2,1.1,d.a)*.75); }`

// ---- The ring: crowd, apron, mat, stains and the lit liquid.

export const RING_FS = HEAD + LIB + `
in vec2 uv; out vec4 o;
uniform vec2 res; uniform vec2 cam; uniform float zoom; uniform float time; uniform float hype; uniform float flashes;
uniform sampler2D field, stain, canvasTex, vu, vv; uniform float drained; uniform vec3 tint; uniform float bare;
vec4 F(vec2 w){ return texture(field,vec2(w.x/1280.,1.-w.y/720.)); }
float H(vec4 d){ float s=d.r+d.g*.95+d.b*.9+d.a*.12; return s/(1.+s*.45); }
vec3 crowd(vec2 w){
  // Heads seen from the rafters, in rows that lean toward the ring.
  vec2 e=max(vec2(30.)-w,w-vec2(1250.,690.)); float far=max(e.x,e.y);
  vec3 c=vec3(.020,.014,.022);
  vec2 g=w/vec2(30.,28.); g.x+=mod(floor(g.y),2.)*.5; vec2 id=floor(g), f=fract(g)-.5;
  float h=hash(id), h2=hash(id+7.7);
  f+=vec2(sin(time*(2.+h*3.)+h*40.),cos(time*(2.5+h2*3.)+h2*30.))*(.05+.10*hype);
  float lit=exp(-max(far,0.)/60.)*.34;
  float head=smoothstep(.34,.27,length(f)), sh=smoothstep(.52,.40,length(f*vec2(.8,1.3)));
  vec3 cloth=mix(vec3(.10,.05,.06),vec3(.07,.08,.13),h2)*(.6+.8*h);
  vec3 hair=mix(vec3(.05,.03,.03),vec3(.16,.09,.05),h*h);
  c=mix(c,cloth*(.07+1.3*lit),sh); c=mix(c,hair*(.06+1.5*lit),head);
  float ft=floor(time*9.); float pop=step(1.-.0016*flashes,hash(id+ft*1.37));
  c+=pop*vec3(3.6,3.8,4.4)*exp(-dot(f,f)*46.);
  return c;
}
void main(){
  vec2 px=vec2(uv.x,1.-uv.y)*res; vec2 w=(px-res*.5)/zoom+cam;
  vec2 inset=min(w-vec2(40.),vec2(1240.,680.)-w); float edge=min(inset.x,inset.y);
  vec3 col;
  if(edge<0. && bare<.5){
    if(edge>-22.){
      // Apron: the padded lip of the ring.
      float t=-edge/22.; col=mix(vec3(.42,.05,.07),vec3(.13,.015,.025),t);
      float along=inset.x<inset.y?w.y:w.x; col*=.86+.14*step(.5,fract(along/46.));
      col*=1.-.5*smoothstep(.75,1.,t);
    } else col=crowd(w);
    o=vec4(col,1); return;
  }
  vec2 e=vec2(1.6,0);
  vec4 d=F(w); float h=H(d);
  float hx=H(F(w+e.xy))-H(F(w-e.xy)), hy=H(F(w+e.yx))-H(F(w-e.yx));
  vec2 g=vec2(hx,hy)*3.4; vec3 n=normalize(vec3(-g,1.));
  float cover=smoothstep(.085,.20,h);

  // Mat, seen through the liquid with a little refraction.
  vec2 mw=w+n.xy*cover*7.;
  vec3 m=texture(canvasTex,vec2(mw.x/1280.,mw.y/720.)).rgb; m*=m;
  vec4 st=texture(stain,vec2(w.x/1280.,1.-w.y/720.));
  float grain=.72+.5*fbm(w*.09);
  m=mix(m,m*vec3(.50,.10,.085),clamp(st.r*grain,0.,1.)*.86*(1.-bare));
  m=mix(m,m*vec3(.62,.70,.18),st.g*grain*.55*(1.-bare));
  m=mix(m,vec3(.035,.025,.022),st.a*grain*.72*(1.-bare));
  // Two hanging lights and a soft fall-off to the corners.
  vec2 c=(w-vec2(640.,350.))/vec2(760.,520.); float lamp=mix(1.18-.62*dot(c,c),1.2,bare);
  m*=lamp; m*=mix(smoothstep(-6.,26.,edge)*.35+.65,1.,bare);
  // Thickness casts a thin shadow away from the light.
  float hs=H(F(w-vec2(3.2,4.6))); m*=1.-.42*smoothstep(.10,.42,hs)*(1.-cover);

  float speed=length(vec2(texture(vu,vec2(w.x/1280.,w.y/720.)).r,texture(vv,vec2(w.x/1280.,w.y/720.)).r));
  float fast=smoothstep(220.,760.,speed);

  // Light through coloured liquid (Beer-Lambert), one absorption per liquid.
  vec3 ab=d.r*tint*2.2+d.g*vec3(2.0,.10,3.4)+d.b*vec3(1.7,.55,.10);
  vec3 through=m*exp(-ab);
  float wsum=d.r+d.g+d.b+.001;
  vec3 blood=mix(vec3(.62,.62,.62)*exp(-tint*2.),vec3(.95)*exp(-tint*1.25),fast);
  vec3 body=(d.r*blood+d.g*mix(vec3(.28,.62,.02),vec3(.55,1.,.05),fast)+d.b*vec3(.42,.74,.95))/wsum;
  float thick=1.-exp(-(d.r*.9+d.g*1.3+d.b*1.1));
  vec3 liq=mix(through,body*lamp*.62,thick*.72);
  // Frost: crazed white crystal.
  float fr=smoothstep(.12,.7,d.b)*step(d.r*.35,d.b);
  float cr=abs(noise(w*.16)-.5)*2.; cr=smoothstep(.16,.0,cr)+smoothstep(.10,.0,abs(noise(w*.33+9.)-.5)*2.)*.6;
  liq=mix(liq,vec3(.62,.86,1.)*lamp*.9,fr*.45); liq+=fr*cr*vec3(.5,.6,.7)*.55;
  // Highlights from the light rig.
  vec3 v=vec3(0,0,1); float sp=0.;
  vec3 l1=normalize(vec3(-.42,-.55,.82)), l2=normalize(vec3(.55,-.30,.80));
  sp+=pow(max(dot(n,normalize(l1+v)),0.),190.)*1.5; sp+=pow(max(dot(n,normalize(l2+v)),0.),260.)*.9;
  float bar=smoothstep(.030,.0,abs(n.y+.20+.05*sin(n.x*9.)))*smoothstep(.32,.0,abs(n.x)); 
  float rim=pow(1.-n.z,1.6);
  liq+=(sp*1.25+bar*.22)*vec3(1.,.95,.88)*(.55+.45*lamp)*cover;
  liq+=rim*body*.7; liq*=1.-.35*smoothstep(.0,.6,g.y*.6+g.x*.3)*cover;
  liq+=fast*thick*body*.55;
  // Streaks of foam where it really moves.
  col=mix(m,liq,cover);

  // Fire rides on top.
  float fi=d.a; if(fi>.01){
    float fl=fbm(vec2(w.x*.030,w.y*.030+time*2.6)+n.xy*1.5)*1.25+fbm(w*.09-time*1.7)*.45;
    float k=smoothstep(.10,1.35,min(fi,1.1)*(.25+fl*1.25));
    vec3 fc=mix(vec3(1.05,.06,.010),vec3(1.45,.33,.02),smoothstep(.2,.72,k)); fc=mix(fc,vec3(1.75,.92,.16),smoothstep(.78,1.,k));
    col=mix(col,fc,k*.85); col+=vec3(.9,.22,.04)*smoothstep(0.,.7,fi)*.22;
  }
  if(drained>0.){ float r=length(w-vec2(640.,360.)); col*=mix(1.,smoothstep(20.,40.,r)*.35+.65,1.); }
  o=vec4(col,1);
}`

// ---- Sprites: fighters, foes, shots and marks, all drawn as signed distances.

export const SPRITE_VS = HEAD + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; layout(location=3) in vec4 d;
uniform vec2 res; uniform vec2 cam; uniform float zoom;
out vec2 p; flat out float ang; flat out vec4 B; flat out vec4 C2; flat out vec4 D; flat out float px;
void main(){
  vec2 q=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1);
  float pad = b.x>63.5 ? 12. : b.x>59.5 ? 1.7 : 2.5;
  p=q*pad; ang=a.w; B=b; C2=c; D=d; px=1.2/(zoom*a.z);
  vec2 w=a.xy+p*a.z; vec2 s=((w-cam)*zoom)/(res*.5);
  gl_Position=vec4(s.x,-s.y,0,1);
}`
export const SPRITE_FS = HEAD + LIB + `
in vec2 p; flat in float ang; flat in vec4 B; flat in vec4 C2; flat in vec4 D; flat in float px; out vec4 o;
uniform float time;
vec4 K=vec4(0);
const vec3 INK=vec3(.030,.012,.018), BONE=vec3(.93,.86,.72), RED=vec3(.70,.018,.032), GOLD=vec3(1.0,.52,.05);
void put(float d,vec3 c,float a){ float m=smoothstep(px,-px,d)*a; K=vec4(c*m,m)+K*(1.-m); }
void put(float d,vec3 c){ put(d,c,1.); }
mat2 R(float a){ float s=sin(a),c=cos(a); return mat2(c,-s,s,c); }
float seg(vec2 q,vec2 a,vec2 b){ vec2 v=q-a,w=b-a; return length(v-w*clamp(dot(v,w)/dot(w,w),0.,1.)); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float heart(vec2 q){ q=vec2(abs(q.x),-q.y*1.0+.52); q/=1.0;
  if(q.y+q.x>1.) return sqrt(dot(q-vec2(.25,.75),q-vec2(.25,.75)))-sqrt(2.)/4.;
  vec2 a=q-vec2(0,1), b=q-.5*max(q.x+q.y,0.); return sqrt(min(dot(a,a),dot(b,b)))*sign(q.x-q.y); }
// Sticker edge: bone halo, ink line, then the fill.
void body(float d,vec3 c){ put(d-.20,BONE); put(d-.09,INK); put(d,c); }
void glove(vec2 q,float r,vec3 c){ body(length(q)-r,c); put(length(q-vec2(-.28,-.3)*r)-r*.22,c*1.6+.12); put(abs(length(q-vec2(r*.1,r*.35))-r*.35)-.012,INK,.7); }
void eyes(vec2 q,vec2 look,float s,float mad){
  for(int i=0;i<2;i++){ float sx=i==0?-1.:1.; vec2 e=q-vec2(sx*.30*s,-.10*s);
    float ball=length(e*vec2(1.,.86))-.21*s; float brow=dot(e-vec2(0,-.05*s),normalize(vec2(-sx*mad,-1.)))-.06*s;
    put(max(ball,brow)-.035,INK); put(max(ball,brow),BONE*1.05); put(max(length(e-look*.09*s)-.095*s,brow),INK); } }
void gloss(vec2 q,float r){ put(length((q-vec2(-.36,-.42)*r)*R(.7)*vec2(1.,1.9))-r*.17,vec3(1.),.55); }
void main(){
  int k=int(B.x+.5); vec2 q=p; vec2 dir=vec2(cos(ang),sin(ang)); vec2 f=R(ang)*p; f=vec2(dot(p,dir),dot(p,vec2(-dir.y,dir.x)));
  float seed=C2.w, fl=B.w, t=time;
  vec2 vel=D.xy; float sp=length(vel); vec2 vd=sp>1.?vel/sp:vec2(1,0);
  float st=clamp(sp/900.,0.,.35);
  // Squash along the direction of travel.
  if(k<=20){ float al=dot(p,vd), ac=dot(p,vec2(-vd.y,vd.x)); q=vd*al*(1.-st*.55)+vec2(-vd.y,vd.x)*ac*(1.+st*.5); }
  if(k<=22) put(length((p-vec2(.16,.34))*vec2(1.,1.15))-1.02,vec3(.02,.0,.005),.34);
  float wob=sin(atan(q.y,q.x)*3.+t*5.+seed)*.05+sin(atan(q.y,q.x)*5.-t*4.+seed)*.03;

  if(k==1||k==8||k==9){ // clot, mite, heavy bag
    float r=length(q)-1.-wob*(k==9?.2:1.);
    if(k==9){ body(r,vec3(.40,.10,.045)); put(abs(q.y-.35)-.05,INK*2.,.8); put(abs(q.y+.35)-.05,INK*2.,.8); put(max(abs(length(q)-.36)-.07,-1.),BONE); put(length(q)-.12,RED); gloss(q,1.); }
    else {
      if(k==1){ vec2 s1=dir*1.02+vec2(-dir.y,dir.x)*.62, s2=dir*1.02-vec2(-dir.y,dir.x)*.62; float j=sin(t*9.+seed)*.16;
        body(r,vec3(.20,.018,.035)); put(length(q-vec2(.2,.3))-.72,vec3(.27,.025,.045),.7);
        glove(p-s1-dir*j,.33,vec3(.46,.03,.05)); glove(p-s2+dir*j,.33,vec3(.46,.03,.05)); }
      else body(r,vec3(.30,.02,.05));
      eyes(q-dir*.12,dir,1.05,.62); gloss(q,1.); }
  } else if(k==2){ // leech
    float s=0.; float d=1e3; for(int i=0;i<5;i++){ float u=float(i)*.42; vec2 c=vec2(-u+.3,sin(t*11.-u*3.+seed)*.22*u); d=smin(d,length(f-c)-(.66-u*.20+D.w*.22),.25); }
    body(d,mix(vec3(.13,.05,.19),vec3(.42,.02,.07),clamp(D.w,0.,1.)));
    put(max(d+.10,abs(fract(f.x*3.)-.5)*.33-.05),vec3(.26,.12,.34),.55);
    vec2 m=f-vec2(.62,0); put(length(m)-.30,INK); put(length(m)-.23,vec3(.55,.03,.07)); for(int i=0;i<6;i++){ float a=float(i)*1.047+t*2.; put(length(m-vec2(cos(a),sin(a))*.17)-.05,BONE); }
    eyes(f.yx*vec2(1,-1)+vec2(0,.02),vec2(0,-1),.72,.5);
  } else if(k==3){ // spitter
    float puff=B.z; float r=length(q)-1.-puff*.14-wob*.5; vec2 n1=f-vec2(1.0+puff*.1,0.); 
    float noz=max(abs(n1.y)-.30-n1.x*.18,abs(n1.x)-.36); body(min(r,noz-.02),vec3(.055,.13,.34)); put(noz,vec3(.09,.22,.52)); put(max(abs(n1.y)-.24,abs(n1.x-.30)-.05),mix(INK,vec3(1.6,.12,.06),puff));
    put(length(q-dir*-.25)-.5,vec3(.08,.19,.46),.7); eyes(q+dir*.18,dir,1.0,.35+puff*.5); gloss(q,1.);
  } else if(k==4){ // blister
    float sw=B.z; float pulse=sin(t*(5.+sw*22.))*.05*(1.+sw*2.); float r=length(q)-.98-pulse-wob;
    body(r,mix(vec3(.42,.56,.05),vec3(.95,.80,.10),sw*(.5+.5*sin(t*22.)))); for(int i=0;i<6;i++){ float a=float(i)*1.05+seed; vec2 c=vec2(cos(a),sin(a))*(.55+.12*sin(seed+float(i)*4.)); put(length(q-c)-.17,vec3(.75,.88,.18)); put(length(q-c+.05)-.06,vec3(1.,1.,.8)); }
    eyes(q-dir*.1,dir,1.05,-.25); gloss(q,1.);
  } else if(k==5){ // scab
    float r=length(q)-.92; body(r,vec3(.38,.05,.05)); float arm=D.z;
    if(arm>.0){ float a=atan(q.y,q.x)+ang*.0; float c=floor((a+3.1416)/1.0472); float fa=fract((a+3.1416)/1.0472)-.5; float on=step((c+.5)/6.,arm+.05);
      float pl=max(abs(length(q)-.86)-.24,abs(fa)*length(q)*1.05-.44); put(pl-.09,INK,on); put(pl,vec3(.34,.20,.13),on); put(pl+.10,vec3(.46,.29,.19),on*.8); put(abs(length(q)-.92-.1*fa)-.018,INK,on*.5); }
    eyes(q-dir*.08,dir,.95,.8); float ch=B.z; put(abs(length(q)-1.32)-.04,vec3(2.2,.25,.1),ch*(.5+.5*sin(t*30.)));
  } else if(k==6){ // splitter
    float d=1e3; for(int i=0;i<3;i++){ float a=seed+float(i)*2.094+sin(t*1.5)*.2; d=smin(d,length(q-vec2(cos(a),sin(a))*.46)-.56,.24); }
    body(d,vec3(.03,.24,.22)); for(int i=0;i<3;i++){ float a=seed+float(i)*2.094+sin(t*1.5)*.2; vec2 c=vec2(cos(a),sin(a))*.46; put(length(q-c)-.40,vec3(.04,.34,.31),.7); eyes(q-c,dir,.62,.6); }
  } else if(k==7){ // razor
    float a=atan(p.y,p.x)-B.z; float s=fract(a/6.2832*8.); float r=length(p)-(.82+.42*s); body(r,vec3(.50,.53,.58)); put(length(p)-.66,vec3(.30,.32,.36)); put(length(p)-.52,INK); put(length(p)-.46,RED); eyes(p,vd,.8,.9);
  } else if(k==10){ // the Coagulant
    float a=atan(q.y,q.x); float r=length(q)-1.-.05*sin(a*7.+t*2.)-.035*sin(a*11.-t*3.); body(r,vec3(.17,.012,.026)); 
    float n=fbm(q*2.6+seed); put(r+.08,mix(vec3(.12,.008,.02),vec3(.36,.02,.045),n),.9); for(int i=0;i<9;i++){ float b=float(i)*.7+seed; put(length(q-vec2(cos(b),sin(b))*(.62+.12*sin(b*3.)))-.10,vec3(.46,.04,.06)); }
    vec2 s1=dir*1.0+vec2(-dir.y,dir.x)*.72,s2=dir*1.0-vec2(-dir.y,dir.x)*.72; glove(p-s1-dir*.08*sin(t*5.),.38,vec3(.58,.025,.045)); glove(p-s2+dir*.08*sin(t*5.),.38,vec3(.58,.025,.045));
    eyes(q-dir*.1,dir,1.1,.85); vec2 mo=q-dir*.12-vec2(0,.36); put(max(abs(mo.x)-.34,abs(mo.y)-.085),INK); put(max(abs(mo.x)-.30,abs(mo.y)-.05),BONE); put(abs(fract(mo.x*8.)-.5)*.12-.012+step(.3,abs(mo.x))+step(.05,abs(mo.y)),INK);
    if(D.w>.5&&D.w<1.5) for(int i=0;i<4;i++){ float b=t*3.+float(i)*1.57; vec2 c=vec2(cos(b)*.9,-1.15+sin(b)*.25); put(length(p-c)-.12,GOLD*1.6); }
  } else if(k==11){ // the Leech Queen
    float d=length(f*vec2(.92,1.))-1.; body(d-wob*.4,vec3(.17,.045,.24)); put(length(f+vec2(.25,0))-.66,vec3(.25,.08,.34),.8);
    vec2 m=f-vec2(.52,0); put(length(m)-.48,INK); put(length(m)-.40,vec3(.50,.02,.06)); put(length(m)-.24-.05*sin(t*7.),INK); for(int i=0;i<10;i++){ float a=float(i)*.628+t*1.4; put(length(m-vec2(cos(a),sin(a))*.35)-.065,BONE); }
    for(int i=0;i<3;i++){ float a=float(i-1)*.42; vec2 c=vec2(-.62-.12*cos(a*3.),sin(a)*1.35); put(length(f-c)-.17,INK); put(length(f-c)-.125,GOLD*1.3); put(length(f-c-vec2(.03,0))-.05,INK); }
    for(int i=0;i<5;i++){ float a=2.35+float(i)*.40; vec2 c=vec2(cos(a),sin(a)); put(seg(f,c*.98,c*1.36)-.05,INK); put(length(f-c*1.36)-.09,GOLD); }
  } else if(k==22){ // her tail
    float d=length(p)-1.; body(d,mix(vec3(.15,.04,.21),vec3(.24,.07,.32),mod(B.z,2.))); put(abs(length(p)-.62)-.05,vec3(.30,.12,.40),.7);
  } else if(k==12||k==20){ // the Champ, and you
    bool you=k==20; float beat=you?B.z:t*2.2; float b=fract(beat); float th=exp(-b*7.)*.10+exp(-fract(b+.72)*9.)*.05; float hurt=you?B.w:0.;
    float s=1.62*(1.+th+hurt*.16); vec2 h=q/s; h.x*=1.+hurt*.15; float d=heart(h-vec2(0,.02))*s;
    vec3 c=you?mix(vec3(.80,.020,.040),vec3(1.5,.30,.04),C2.x*(.6+.4*sin(t*18.))):vec3(.035,.022,.034);
    if(you){ int fi=int(C2.w+.5); if(fi==1) c=vec3(1.05,.20,.015); if(fi==2) c=vec3(.09,.36,.72); if(fi==3) c=vec3(.26,.50,.03); if(fi==4) c=vec3(.85,.52,.02); if(C2.x>.5) c=mix(c,vec3(1.8,.9,.2),.4+.3*sin(t*18.)); }
    // Stubs of artery on top, under the body.
    vec2 a1=q-vec2(.16,-.78); float tube=min(seg(q,vec2(.10,-.5),vec2(.20,-1.02))-.17,seg(q,vec2(-.20,-.5),vec2(-.34,-.90))-.12); body(tube,c*.75); 
    body(d,c); put(max(d+.10,-(length(q-vec2(-.1,-.15))-.86)),c*.45,.55); gloss(q-vec2(-.12,.02),1.0);
    eyes(q-dir*.10-vec2(0,-.02),dir,.98,you?.42:.85);
    float fire=you?D.z:0.; vec2 sd=vec2(-dir.y,dir.x); vec3 gc=you?vec3(.93,.80,.55):GOLD*.9; if(you) gc=mix(vec3(.75,.02,.05),vec3(.95,.10,.08),.5); if(!you) gc=vec3(.80,.52,.10);
    vec2 g1=dir*(1.02+fire*.22)+sd*.34*(1.-fire*.6), g2=dir*(.86-fire*.05)-sd*.72; glove(p-g2,.33,gc); glove(p-g1,.38,gc);
    if(you&&C2.z>.5){ put(abs(length(p)-1.75-.03*sin(t*6.))-.035,GOLD*1.8,.85); }
    if(you&&C2.y>.01&&C2.y<5.) { float m=.5+.5*sin(t*40.); K*=1.-.35*m; }
  } else if(k==21){ body(length(p)-.85,vec3(.85,.03,.05)); eyes(p,dir,.95,.4); gloss(p,.9);
  } else if(k==30){ put(length(f*vec2(.8,1.))-1.35-.1*sin(t*20.),vec3(2.0,.22,.08),.28); body(length(f*vec2(.82,1.))-.82,vec3(.10,.01,.02)); put(length(f-vec2(.2,0))-.36,vec3(2.4,.35,.10)); 
  } else if(k==31){ put(length(f*vec2(.7,1.))-1.3,vec3(1.8,1.2,.3),.35); body(length(f*vec2(.8,1.))-.8,GOLD*1.5); put(length(f-vec2(.1,0))-.4,vec3(2.6,2.,.9));
  } else if(k==40){ // a tooth
    float bl=B.z<4.?step(.5,fract(B.z*3.)):1.; put(length(f-vec2(.15,.3))-.8,vec3(0),.25*bl); vec2 h=f; float d=length(h-vec2(0,-.25))-.62; d=smin(d,seg(h,vec2(-.30,0),vec2(-.34,.72))-.20,.2); d=smin(d,seg(h,vec2(.30,0),vec2(.34,.72))-.20,.2); put(d-.16,INK,bl); put(d,vec3(1.05,1.0,.86),bl); put(length(h-vec2(-.2,-.4))-.16,vec3(1.5),bl*.9);
  } else if(k==50){ // a post
    put(length(p-vec2(.10,.20))-1.12,vec3(.02,0,.005),.42); body(length(p)-.96,vec3(.55,.03,.05)); float a=atan(p.y,p.x); put(max(abs(length(p)-.80)-.10,-1.),mix(vec3(.55,.03,.05),BONE,step(.5,fract(a/6.2832*8.)))); put(length(p)-.62,INK); put(length(p)-.56,vec3(.62,.60,.55)); put(length(p-vec2(-.15,-.18))-.26,vec3(1.1,1.08,1.),.7);
  } else if(k==60){ // climbing in
    float u=clamp(1.-B.z/1.1,0.,1.); float r=length(p); float a=atan(p.y,p.x)+t*3.; put(abs(r-1.35+u*.35)-.06,vec3(1.3,.06,.06),step(.5,fract(a/6.2832*8.))*(.4+.6*u)); put(r-u*.95,INK,.35+.5*u); vec2 x=abs(R(.785)*p); put(max(min(x.x,x.y)-.10,max(x.x,x.y)-.55),vec3(1.5,.10,.08),.85*(1.-u*.6));
  } else if(k==61){ float r=length(p); float a=atan(p.y,p.x); float sw=sin(a*3.+log(r+.05)*7.+ang*(C2.w>.5?1.:1.)); put(r-1.,INK,.18*smoothstep(1.05,.2,r)); put(max(-sw*.2,r-1.),C2.w>.5?vec3(.35,.7,.05):vec3(1.2,.12,.10),.26*smoothstep(1.,.3,r)*min(B.y*4.,1.));
  } else if(k==62){ float u=clamp(1.-B.z/.6,0.,1.); vec3 c=C2.w>.5?vec3(.5,1.1,.08):vec3(1.5,.08,.08); float r=length(p); put(abs(r-1.)-.025,c,.8); put(r-u,c,.25+.25*u);
  } else if(k==63){ float r=length(p); put(r-1.12,vec3(.20,.19,.18)); put(r-1.,INK); vec2 g=abs(fract(p*3.)-.5); put(max(min(g.x,g.y)-.12,r-.96),vec3(.36,.35,.33)); 
  } else if(k==64){ float w=.9+.1*sin(t*30.); float u=clamp(1.-B.z,0.,1.); float d=max(abs(f.y)-w,-f.x); float ch=step(.5,fract(f.x*.6-t*4.+abs(f.y)*.5)); put(d,vec3(1.5,.06,.05),(.10+.20*ch)*(.4+u)*smoothstep(12.,2.,f.x)); }

  if(k<=12||k==22){
    if(C2.y>.02&&C2.z<=0.) K.rgb=mix(K.rgb,vec3(.42,.68,.95)*K.a,C2.y*.5);
    if(C2.z>0.){ float n=noise(p*3.+seed); K.rgb=mix(K.rgb,mix(vec3(.45,.78,1.),vec3(1.1,1.25,1.4),smoothstep(.45,.7,n))*K.a,.74); }
    if(C2.x>0.){ float n=noise(p*3.+vec2(seed,t*6.)); K.rgb+=vec3(2.,.5,.06)*smoothstep(.45,.85,n)*K.a*.8; }
  }
  if(k<=22&&k!=20) K.rgb=mix(K.rgb,vec3(1.7,1.6,1.5)*K.a,clamp(fl,0.,1.)*.62);
  if(K.a<.004) discard; o=K;
}`

// ---- Sparks, embers, chips and confetti (dry motes).

export const SPARK_VS = HEAD + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec2 res,cam; uniform float zoom;
out vec2 q; flat out float kind; flat out float life; flat out float id;
void main(){ vec2 c=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1); kind=b.x; life=b.y; q=c; id=float(gl_InstanceID);
  vec2 v=vec2(b.z,b.w-60.); float s=length(v); vec2 d=s>1.?v/s:vec2(1,0); float st=(kind>3.5&&kind<4.5)?1.+s/90.:1.;
  float r=a.w*(kind<3.5?1.6:1.); vec2 w=a.xy+d*c.x*r*st+vec2(-d.y,d.x)*c.y*r*(st>1.?.6:1.); w.y-=a.z*.6;
  vec2 p=((w-cam)*zoom)/(res*.5); bool dry=kind>2.5&&kind<9.5; gl_Position=dry?vec4(p.x,-p.y,0,1):vec4(9.); }`
export const SPARK_FS = HEAD + `
in vec2 q; flat in float kind; flat in float life; flat in float id; out vec4 o;
void main(){ float d=dot(q,q); if(kind<3.5){ if(d>1.)discard; float k=(1.-d)*(1.-d)*min(life*2.,1.); o=vec4(mix(vec3(1.6,.12,.02),vec3(3.6,1.7,.3),life)*k,k*.2); }
  else if(kind<4.5){ if(d>1.)discard; float k=(1.-d); o=vec4(vec3(2.2,2.6,3.6)*k*life,k*.2*life); }
  else if(kind<5.5){ vec2 a=abs(q); float m=step(a.x*.6+a.y,.8); if(m<.5)discard; o=vec4(vec3(.30,.18,.12)*(1.-.4*q.y),1.); }
  else { if(d>1.)discard; float k=(1.-d)*.25*life; o=vec4(vec3(.9)*k,k); } }`

export const BOLT_VS = HEAD + `
layout(location=0) in vec4 a; layout(location=1) in float life; uniform vec2 res,cam; uniform float zoom;
out vec2 q; flat out float L; flat out float len;
void main(){ vec2 c=vec2((gl_VertexID&1),(gl_VertexID>>1)*2-1); vec2 v=a.zw-a.xy; float l=length(v)+.01; vec2 d=v/l; len=l; L=life;
  vec2 w=a.xy+v*c.x+vec2(-d.y,d.x)*c.y*26.; q=vec2(c.x*l,c.y*26.); vec2 p=((w-cam)*zoom)/(res*.5); gl_Position=vec4(p.x,-p.y,0,1); }`
export const BOLT_FS = HEAD + LIB + `
in vec2 q; flat in float L; flat in float len; out vec4 o; uniform float time;
void main(){ float e=smoothstep(0.,20.,q.x)*smoothstep(0.,20.,len-q.x); float s=floor(time*30.);
  float j=((noise(vec2(q.x*.07,s*3.1))-.5)*26.+(noise(vec2(q.x*.2,s*7.7))-.5)*12.)*e; float d=abs(q.y-j); float a=min(L*8.,1.);
  vec3 c=vec3(2.6,3.0,4.6)*smoothstep(2.6,.4,d)+vec3(.35,.55,1.7)*exp(-d*.28); o=vec4(c*a,smoothstep(2.6,.4,d)*a); }`

// ---- Ropes and turnbuckles, over everything in the ring.

export const ROPE_FS = HEAD + `
in vec2 uv; out vec4 o; uniform vec2 res,cam; uniform float zoom,time; uniform vec4 twang[4];
const vec3 INK=vec3(.03,.012,.018);
vec4 K=vec4(0); float px;
void put(float d,vec3 c,float a){ float m=smoothstep(px,-px,d)*a; K=vec4(c*m,m)+K*(1.-m); }
void main(){
  vec2 w=(vec2(uv.x,1.-uv.y)*res-res*.5)/zoom+cam; px=1./zoom;
  vec2 i=min(w-vec2(40.),vec2(1240.,680.)-w); float e=min(i.x,i.y); if(e>70.||e<-30.) discard;
  for(int s=0;s<4;s++){
    bool side=s<2; float along=side?w.y:w.x, off=s==0?w.x-40.:s==1?1240.-w.x:s==2?w.y-40.:680.-w.y; float L=side?720.:1280.;
    if(along<40.||along>L-40.) continue;
    vec4 t=twang[s]; float span=exp(-pow((along-t.x)/150.,2.)); float push=t.y*span*sin(time*46.)*1.; push-=t.y*.6*span;
    push*=smoothstep(40.,110.,along)*smoothstep(L-40.,L-110.,along);
    for(int r=0;r<3;r++){ float c=-9.+float(r)*8.; float d=abs(off-c-push*(1.+.25*float(r)))-1.7;
      put(d-3.2+1.4,vec3(0),.16); put(d-1.1,INK,1.); vec3 col=r==1?vec3(.82,.76,.64):vec3(.70,.025,.045); put(d,col*(1.+.25*sin(along*.9)),1.); put(d+1.1,col*1.7+.1,.8); } }
  for(int cx=0;cx<2;cx++) for(int cy=0;cy<2;cy++){ vec2 c=vec2(cx==0?38.:1242.,cy==0?38.:678.); vec2 q=w-c; vec3 col=(cx==cy)?(cx==0?vec3(.72,.02,.045):vec3(.05,.14,.42)):vec3(.86,.80,.68);
    vec2 a=abs(q-vec2(2.,4.))-15.; put(length(max(a,0.))-6.,vec3(0),.3); a=abs(q)-13.; float d=length(max(a,0.))+min(max(a.x,a.y),0.)-5.; put(d-2.2,INK,1.); put(d,col,1.); put(d+5.,col*.72,1.); put(length(q)-5.,vec3(.8,.78,.7),1.); }
  if(K.a<.004) discard; o=K; }`

// ---- Bloom and the final print.

export const DOWN_FS = HEAD + `
in vec2 uv; out vec4 o; uniform sampler2D src; uniform vec2 texel; uniform float first;
void main(){ vec4 s=texture(src,uv)*4.; s+=texture(src,uv+texel*vec2(1,1))+texture(src,uv+texel*vec2(-1,1))+texture(src,uv+texel*vec2(1,-1))+texture(src,uv+texel*vec2(-1,-1)); s/=8.;
  if(first>.5){ float l=max(s.r,max(s.g,s.b)); s.rgb*=smoothstep(1.05,2.1,l); s.rgb=min(s.rgb,vec3(6.)); } o=vec4(s.rgb,1); }`
export const UP_FS = HEAD + `
in vec2 uv; out vec4 o; uniform sampler2D src; uniform vec2 texel;
void main(){ vec3 s=vec3(0); s+=texture(src,uv+texel*vec2(-2,0)).rgb+texture(src,uv+texel*vec2(2,0)).rgb+texture(src,uv+texel*vec2(0,2)).rgb+texture(src,uv+texel*vec2(0,-2)).rgb;
  s+=2.*(texture(src,uv+texel*vec2(1,1)).rgb+texture(src,uv+texel*vec2(-1,1)).rgb+texture(src,uv+texel*vec2(1,-1)).rgb+texture(src,uv+texel*vec2(-1,-1)).rgb); o=vec4(s/12.,1); }`
export const PRINT_FS = HEAD + LIB + `
in vec2 uv; out vec4 o; uniform sampler2D scene, bloom; uniform vec2 res; uniform float time,hurt,grey,rush,punch,low;
void main(){
  vec2 c=uv-.5; vec2 u=uv; float r=dot(c,c);
  // A blow bends the glass outward for a moment.
  u-=c*punch*.055*(1.-r*2.);
  float ab=(hurt*.007+rush*.0016+punch*.004)*(.3+r*3.); vec3 s;
  s.r=texture(scene,u+c*ab).r; s.g=texture(scene,u).g; s.b=texture(scene,u-c*ab).b;
  s+=texture(bloom,u).rgb*.62;
  s=mix(s,vec3(dot(s,vec3(.3,.59,.11)))*vec3(1.05,.95,.9),grey*.75);
  float beat=.6+.4*sin(time*7.);
  s=mix(s,vec3(.42,.0,.015),clamp(smoothstep(.10,.52,r)*(hurt*.9+low*.42*beat),0.,.8));
  s+=vec3(.55,.16,.02)*rush*smoothstep(.12,.5,r)*(.35+.2*sin(time*11.));
  s*=1.-.36*smoothstep(.16,.62,r);
  // Filmic shoulder, then gamma.
  s=max(s*.74,0.); s=(s*(2.51*s+.10))/(s*(2.43*s+.59)+.14); s=pow(s,vec3(1./2.2));
  s+=(hash(uv*res+fract(time)*91.)-.5)*.028;
  o=vec4(s,1); }`
export const FADE_FS = HEAD + `out vec4 o; uniform float amount; void main(){ o=vec4(0,0,0,amount); }`
