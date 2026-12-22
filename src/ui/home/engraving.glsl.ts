// The engraved objects on the home page. Pass one ray-marches a solid and
// writes its light, line position, depth and normal. Pass two cuts lines whose
// width follows the light, the way an engraver shades with one tool.

/** The order of the shapes in the shader's `shape` function. */
export const SHAPES = [
  'video', 'webshot', 'shot', 'code', 'image', 'qr', 'badge', 'favicon',
  'diff', 'markdown', 'json', 'html', 'encode', 'regex',
  'httpclient', 'url', 'jwt', 'hash', 'ids', 'timestamp', 'cron',
  'color', 'gradient', 'shadow', 'svgo',
] as const

export const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`

export const SOLID = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) out vec4 surface;
layout(location=1) out vec4 facing;
uniform vec2 res; uniform int from; uniform int to; uniform float mixed; uniform vec2 turn; uniform float period;

float box(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float box2(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float seg(vec2 p, vec2 a, vec2 b){ vec2 q=p-a, d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
float seg3(vec3 p, vec3 a, vec3 b){ vec3 q=p-a, d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
/* A flat outline given depth h, with a softened edge. */
float ext(float d, float z, float h){ vec2 w=vec2(d,abs(z)-h)+.02; return min(max(w.x,w.y),0.)+length(max(w,0.))-.02; }
float tri(vec2 p, vec2 a, vec2 b, vec2 c){
  vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c;
  vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);
  float s=sign(e0.x*e2.y-e0.y*e2.x);
  vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));
  return -sqrt(d.x)*sign(d.y);
}
float ud3(vec3 p, vec3 a, vec3 b, vec3 c){
  vec3 ba=b-a,pa=p-a,cb=c-b,pb=p-b,ac=a-c,pc=p-c,n=cross(ba,ac);
  float k=sign(dot(cross(ba,n),pa))+sign(dot(cross(cb,n),pb))+sign(dot(cross(ac,n),pc));
  vec3 x=ba*clamp(dot(ba,pa)/dot(ba,ba),0.,1.)-pa,y=cb*clamp(dot(cb,pb)/dot(cb,cb),0.,1.)-pb,z=ac*clamp(dot(ac,pc)/dot(ac,ac),0.,1.)-pc;
  return sqrt(k<2.?min(min(dot(x,x),dot(y,y)),dot(z,z)):dot(n,pa)*dot(n,pa)/dot(n,n));
}
float ring(vec2 p, float r, float w){ return abs(length(p)-r)-w; }
float torus(vec3 p, float r, float w){ return length(vec2(length(p.xy)-r,p.z))-w; }
/* One half of a curly brace, opening right. */
float brace(vec2 p){
  p.y=abs(p.y); vec2 o=vec2(-.2,0.); float d=1e3;
  for(int i=1;i<=6;i++){ float a=float(i)/6.*1.5708; vec2 n=vec2(-.2+.18*sin(a),.18-.18*cos(a)); d=min(d,seg(p,o,n)); o=n; }
  d=min(d,seg(p,o,vec2(-.02,.52))); o=vec2(-.02,.52);
  for(int i=1;i<=6;i++){ float a=float(i)/6.*1.5708; vec2 n=vec2(.16-.18*cos(a),.52+.18*sin(a)); d=min(d,seg(p,o,n)); o=n; }
  return min(d,seg(p,o,vec2(.26,.7)))-.075;
}
float window2(vec3 p, vec2 b, float h){
  float d=ext(box2(p.xy,b,.09),p.z,h);
  d=max(d,-box(p-vec3(0.,b.y-.17,h),vec3(b.x-.04,.012,.03),.0));
  for(int i=0;i<3;i++) d=min(d,length((p-vec3(-b.x+.12+float(i)*.1,b.y-.09,h))*vec3(1.,1.,1.4))-.034);
  return d;
}
bool module_(ivec2 c){
  if(c.x<0||c.y<0||c.x>12||c.y>12) return false;
  ivec2 k=c; bool eye=false;
  if(c.x>7) k.x=12-c.x; if(c.y>7) k.y=12-c.y;
  if(k.x<5&&k.y<5&&!(c.x>7&&c.y<5)){ ivec2 e=abs(k-ivec2(2)); int m=max(e.x,e.y); return m!=1; }
  if(k.x<6&&k.y<6&&!(c.x>6&&c.y<6)) return false;
  return fract(sin(dot(vec2(c),vec2(12.9898,78.233)))*43758.5)>.48;
}

float shape(int id, vec3 p){
  float d=1e3;
  if(id==0){ /* film frame and play button */
    d=ext(box2(p.xy,vec2(1.02,.72),.1),p.z,.09);
    float x=mod(p.x+.13,.26)-.13; d=max(d,-box(vec3(x,abs(p.y)-.6,p.z),vec3(.065,.05,.3),.02));
    d=max(d,-box(p-vec3(0.,0.,.1),vec3(.94,.45,.05),.03));
    d=min(d,ext(tri(p.xy,vec2(-.2,.3),vec2(-.2,-.3),vec2(.32,0.))-.05,p.z-.1,.1));
  } else if(id==1){ /* one block lifted off a page */
    d=window2(p+vec3(0.,0.,.2),vec2(1.,.78),.06);
    d=max(d,-box(p-vec3(.28,-.12,-.13),vec3(.5,.36,.05),.03));
    d=min(d,box(p-vec3(-.62,.3,-.13),vec3(.22,.035,.02),.02));
    d=min(d,box(p-vec3(-.62,.12,-.13),vec3(.22,.035,.02),.02));
    d=min(d,box(p-vec3(-.66,-.06,-.13),vec3(.18,.035,.02),.02));
    vec3 q=p-vec3(.28,-.12,.42); d=min(d,ext(box2(q.xy,vec2(.5,.36),.06),q.z,.05));
    d=min(d,box(q-vec3(-.12,.14,.06),vec3(.28,.04,.02),.02));
    d=min(d,box(q-vec3(-.02,0.,.06),vec3(.38,.025,.02),.02));
  } else if(id==2){ /* a window on its backdrop */
    d=ext(box2(p.xy,vec2(1.05,.8),.12),p.z+.22,.05);
    d=min(d,window2(p-vec3(0.,0.,.12),vec2(.76,.54),.07));
    float h=.1+.16*sin(p.x*4.+.6)+.1*p.x; d=min(d,.6*max(max(p.y-h+.16,-p.y-.44),max(abs(p.x)-.66,abs(p.z-.2)-.05)));
  } else if(id==3){ /* </> */
    vec2 q=vec2(abs(p.x),p.y); d=min(seg(q,vec2(.98,0.),vec2(.55,.46)),seg(q,vec2(.98,0.),vec2(.55,-.46)))-.1;
    d=min(d,seg(p.xy,vec2(-.17,-.62),vec2(.17,.62))-.1); d=ext(d,p.z,.17);
  } else if(id==4){ /* framed relief */
    d=ext(box2(p.xy,vec2(1.,.76),.08),p.z,.13); d=max(d,-box(p-vec3(0.,0.,.14),vec3(.88,.64,.17),.03));
    float a=max(p.y+.62-1.05*max(0.,.72-abs(p.x+.28)*1.15),abs(p.z)-.05-.07*clamp(1.-abs(p.x+.28),0.,1.));
    float b=max(p.y+.62-.8*max(0.,.72-abs(p.x-.38)*1.3),abs(p.z-.05)-.1);
    d=min(d,.62*max(min(a,b),max(abs(p.x)-.87,abs(p.y)-.63)));
    d=min(d,length(p-vec3(.42,.32,0.))-.15);
  } else if(id==5){ /* modules as blocks */
    float s=.13; vec2 g=p.xy/s+6.5; ivec2 c=ivec2(floor(g)); vec2 f=(fract(g)-.5)*s;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) if(module_(c+ivec2(x,y))) d=min(d,box(vec3(f-vec2(x,y)*s,p.z-.0),vec3(s*.5+.004,s*.5+.004,.12),.0));
    d=min(d,.09+max(0.,box2(p.xy,vec2(.845),.0)));
    d=min(d,box(p+vec3(0.,0.,.17),vec3(.98,.98,.06),.05));
  } else if(id==6){ /* seal with a check */
    float a=atan(p.y,p.x), r=length(p.xy); d=.7*ext(r-.86-.055*cos(a*14.),p.z,.1);
    d=max(d,-ext(ring(p.xy,.68,.022),p.z-.12,.05));
    d=min(d,ext(min(seg(p.xy,vec2(-.3,0.),vec2(-.08,-.24)),seg(p.xy,vec2(-.08,-.24),vec2(.34,.26)))-.075,p.z-.14,.09));
  } else if(id==7){ /* app icon with the etch groove */
    d=ext(box2(p.xy,vec2(.82),.24),p.z,.2);
    float w=.1*smoothstep(.62,.28,p.x); d=max(d,-max(max(abs(p.y)-w,p.x-.62),-(p.z-.02)));
  } else if(id==8){ /* before and after */
    vec3 q=p-vec3(-.48,.12,-.14); d=ext(box2(q.xy,vec2(.44,.66),.07),q.z,.07); d=min(d,ext(box2(q.xy,vec2(.2,.055),.02),q.z-.1,.05));
    q=p-vec3(.48,-.12,.14); d=min(d,ext(box2(q.xy,vec2(.44,.66),.07),q.z,.07)); d=min(d,ext(min(box2(q.xy,vec2(.2,.055),.02),box2(q.xy,vec2(.055,.2),.02)),q.z-.1,.05));
  } else if(id==9){ /* M and an arrow */
    d=ext(box2(p.xy,vec2(1.06,.68),.13),p.z+.08,.08);
    float m=min(seg(p.xy,vec2(-.7,-.3),vec2(-.7,.3)),seg(p.xy,vec2(-.12,-.3),vec2(-.12,.3)));
    m=min(m,min(seg(p.xy,vec2(-.7,.3),vec2(-.41,-.02)),seg(p.xy,vec2(-.12,.3),vec2(-.41,-.02))))-.07;
    float w=min(seg(p.xy,vec2(.5,.3),vec2(.5,-.24)),min(seg(p.xy,vec2(.5,-.28),vec2(.24,.0)),seg(p.xy,vec2(.5,-.28),vec2(.76,.0))))-.07;
    d=min(d,ext(min(m,w),p.z-.08,.09));
  } else if(id==10){ /* braces */
    vec2 q=vec2(-abs(p.x)+.62,p.y); d=ext(brace(q),p.z,.16);
    d=min(d,length(p-vec3(-.22,0.,0.))-.1); d=min(d,length(p)-.1); d=min(d,length(p-vec3(.22,0.,0.))-.1);
  } else if(id==11){ /* indented lines */
    for(int i=0;i<5;i++){ float y=.68-float(i)*.34; float o=i==0||i==4?0.:i==2?.5:.25; float w=i==0||i==4?.42:i==2?.5:.6;
      d=min(d,box(p-vec3(-.92+o+w,y,0.),vec3(w,.105,.16),.05)); }
  } else if(id==12){ /* zeros and ones */
    vec2 g=vec2(.62,.86); vec2 c=clamp(floor(p.xy/g+vec2(1.5,1.)),vec2(0.),vec2(2.,1.)); vec2 q=p.xy-(c-vec2(1.,.5))*g;
    float one=mod(c.x+c.y,2.);
    float z=abs(box2(q,vec2(.17,.29),.17))-.062; float o=min(seg(q,vec2(.02,-.29),vec2(.02,.29)),seg(q,vec2(.02,.29),vec2(-.12,.17)))-.066; o=min(o,seg(q,vec2(-.13,-.29),vec2(.17,-.29))-.066);
    d=.9*ext(one>.5?o:z,p.z,.13);
  } else if(id==13){ /* dot star */
    vec2 q=p.xy-vec2(.22,.12); d=1e3; for(int i=0;i<3;i++){ float a=float(i)*1.0472+.5236; d=min(d,seg(q,-.62*vec2(cos(a),sin(a)),.62*vec2(cos(a),sin(a)))-.105); }
    d=ext(d,p.z,.17); d=min(d,box(p-vec3(-.74,-.5,0.),vec3(.15,.15,.17),.05));
  } else if(id==14){ /* paper plane */
    p=p.xyz; vec3 n=vec3(1.,.5,0.),l=vec3(-1.,.12,.2),r=vec3(-.34,-.62,.2),k=vec3(-.42,-.12,-.12),b=vec3(-.5,-.62,-.22);
    d=min(ud3(p,n,l,k),ud3(p,n,r,k)); d=min(d,min(ud3(p,n,k,b),1e3)); d-=.018;
  } else if(id==15){ /* chain */
    vec3 q=p-vec3(-.4,-.1,0.); q.xy=mat2(.94,-.34,.34,.94)*q.xy; q.x-=clamp(q.x,-.26,.26); d=torus(q,.27,.1);
    q=p-vec3(.4,.1,0.); q.xy=mat2(.94,-.34,.34,.94)*q.xy; q.yz=mat2(.5,-.866,.866,.5)*q.yz; q.x-=clamp(q.x,-.26,.26); d=min(d,torus(q,.27,.1));
  } else if(id==16){ /* key */
    d=ext(ring(p.xy-vec2(-.6,0.),.3,.1),p.z,.11); d=min(d,ext(box2(p.xy-vec2(.36,0.),vec2(.66,.085),.02),p.z,.11));
    d=min(d,ext(box2(p.xy-vec2(.9,-.17),vec2(.085,.2),.02),p.z,.11)); d=min(d,ext(box2(p.xy-vec2(.6,-.14),vec2(.085,.16),.02),p.z,.11));
  } else if(id==17){ /* hash */
    vec3 q=p; q.x-=q.y*.18; d=box(vec3(abs(q.x)-.32,q.y,q.z-.09),vec3(.1,.86,.1),.03); d=min(d,box(vec3(p.x,abs(p.y)-.32,p.z+.09),vec3(.86,.1,.1),.03));
  } else if(id==18){ /* die */
    d=box(p,vec3(.66),.12); vec3 q=p;
    float k=length(p-vec3(0.,0.,.72))-.17; k=min(k,length(vec3(abs(p.xy)-.32,p.z-.72))-.15);
    k=min(k,min(length(vec3(p.x-.3,p.y-.72,p.z-.3)),length(vec3(p.x+.3,p.y-.72,p.z+.3)))-.17);
    k=min(k,min(length(p-vec3(-.72,0.,0.)),min(length(p-vec3(-.72,.32,.32)),length(p-vec3(-.72,-.32,-.32))))-.16);
    k=min(k,length(vec3(p.x-.72,abs(p.yz)-.3))-.15); d=max(d,-k);
  } else if(id==19){ /* clock */
    d=ext(length(p.xy)-.92,p.z+.04,.1); d=max(d,-ext(length(p.xy)-.78,p.z-.09,.09));
    float a=mod(atan(p.y,p.x)+.2618,.5236)-.2618; vec2 q=length(p.xy)*vec2(cos(a),sin(a)); d=min(d,ext(box2(q-vec2(.66,0.),vec2(.06,.022),.01),p.z-.02,.03));
    d=min(d,ext(seg(p.xy,vec2(0.),vec2(0.,.5))-.045,p.z-.06,.05)); d=min(d,ext(seg(p.xy,vec2(0.),vec2(.34,-.16))-.055,p.z-.06,.05)); d=min(d,ext(length(p.xy)-.09,p.z-.08,.07));
  } else if(id==20){ /* calendar */
    d=ext(box2(p.xy-vec2(0.,-.06),vec2(.86,.76),.1),p.z,.11); d=max(d,-box(p-vec3(0.,-.2,.12),vec3(.76,.52,.05),.03));
    for(int i=0;i<2;i++) d=min(d,torus((p-vec3(-.42+float(i)*.84,.7,.0)).zyx,.16,.045));
    vec2 g=vec2(.36,.32); vec2 c=clamp(floor((p.xy-vec2(0.,-.2))/g+vec2(2.,1.5)),vec2(0.),vec2(3.,2.)); vec2 q=p.xy-vec2(0.,-.2)-(c-vec2(1.5,1.))*g;
    float hot=c.x==2.&&c.y==1.?1.:0.; d=min(d,ext(box2(q,vec2(.115,.095),.03),p.z-.07-.08*hot,.03+.08*hot));
  } else if(id==21){ /* sphere with a cut */
    d=length(p)-.86; vec3 q=vec3(p.x,p.y,p.z); d=max(d,-box(q-vec3(.6,.6,.6),vec3(.6),.0)); d=min(d,length(p)-.42);
  } else if(id==22){ /* sheet in waves */
    float w=.17*sin(p.x*4.2)*(.35+.65*smoothstep(-1.,1.,p.x)); d=.62*box(vec3(p.x,p.y,p.z-w),vec3(1.02,.74,.05),.03);
  } else if(id==23){ /* tile over its shadow */
    d=box(p+vec3(0.,0.,.42),vec3(1.05,.86,.05),.05); d=min(d,ext(box2(p.xy-vec2(0.,.06),vec2(.5,.42),.12),p.z-.3,.08));
  } else { /* curve and its handles */
    vec2 a=vec2(-.86,-.5),b=vec2(-.3,.98),c=vec2(.3,-.98),e=vec2(.86,.5); vec2 o=a; d=1e3;
    for(int i=1;i<=14;i++){ float t=float(i)/14.,u=1.-t; vec2 n=a*u*u*u+b*3.*u*u*t+c*3.*u*t*t+e*t*t*t; d=min(d,seg3(p,vec3(o,0.),vec3(n,0.))-.085); o=n; }
    d=min(d,box(p-vec3(a,0.),vec3(.15),.02)); d=min(d,box(p-vec3(e,0.),vec3(.15),.02));
    d=min(d,min(seg3(p,vec3(a,0.),vec3(-.5,.56,0.)),seg3(p,vec3(e,0.),vec3(.5,-.56,0.)))-.022);
    d=min(d,min(length(p-vec3(-.5,.56,0.)),length(p-vec3(.5,-.56,0.)))-.1);
  }
  return d;
}

float map(vec3 p){
  if(mixed<=0.) return shape(from,p);
  if(mixed>=1.) return shape(to,p);
  return mix(shape(from,p),shape(to,p),mixed);
}
vec3 normalAt(vec3 p){ vec2 e=vec2(.0012,-.0012); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }

void main(){
  vec2 uv=(gl_FragCoord.xy*2.-res)/min(res.x,res.y)*1.42;
  float cy=cos(turn.x),sy=sin(turn.x),cx=cos(turn.y),sx=sin(turn.y);
  mat3 ry=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy), rx=mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx);
  mat3 back=transpose(rx*ry);
  vec3 ro=back*vec3(uv,3.), rd=back*vec3(0.,0.,-1.);
  vec3 lamp=back*vec3(-1.5,1.75,2.1);
  float t=1.2; bool hit=false;
  for(int i=0;i<110;i++){ float d=map(ro+rd*t); if(d<.0008){hit=true;break;} t+=d*.86; if(t>5.) break; }
  if(!hit){ surface=vec4(0.,0.,9.,0.); facing=vec4(0.); return; }
  vec3 p=ro+rd*t,n=normalAt(p);
  /* A lamp close by, so flat faces fall off from the top left. */
  vec3 light=normalize(lamp-p); float near=2.9/max(length(lamp-p),1.); near*=near*near;
  float dif=max(dot(n,light),0.)*near, sh=1.,s=.03;
  for(int i=0;i<22;i++){ float h=map(p+n*.012+light*s); sh=min(sh,9.*h/s); s+=clamp(h,.03,.14); if(sh<.01||s>2.2) break; }
  sh=clamp(sh,0.,1.);
  float ao=clamp(map(p+n*.12)/.12,0.,1.);
  float rim=pow(1.-max(dot(n,-rd),0.),3.);
  float spec=pow(max(dot(reflect(rd,n),light),0.),18.);
  float L=.05+.74*dif*mix(.1,1.,sh)+.1*ao*(.5+.5*n.y)+.3*rim*ao+.35*spec*sh;
  /* Each face is cut along its own direction. */
  vec3 a=abs(n); vec3 dir=a.z>.62?vec3(.34,.94,0.):a.y>.62?vec3(.25,0.,.97):vec3(0.,.8,.6);
  if(a.z<.94&&a.y<.94&&a.x<.94) dir=normalize(vec3(.2,.86,.46));
  vec3 vd=dir-rd*dot(dir,rd);
  float squeeze=1.;
  surface=vec4(clamp(L,0.,1.),dot(p,dir)/period*squeeze,t,1.);
  facing=vec4(back[0]*0.+n,1.);
}`

export const LINES = `#version 300 es
precision highp float;
uniform sampler2D surface; uniform sampler2D facing; uniform float dpr;
out vec4 color;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy); vec4 s=texelFetch(surface,c,0); vec3 n=texelFetch(facing,c,0).xyz;
  float edge=0.; int o=max(1,int(dpr*.75+.5));
  for(int i=0;i<4;i++){ ivec2 d=i==0?ivec2(o,0):i==1?ivec2(-o,0):i==2?ivec2(0,o):ivec2(0,-o);
    vec4 q=texelFetch(surface,c+d,0); vec3 m=texelFetch(facing,c+d,0).xyz;
    edge=max(edge,s.w!=q.w?1.:0.); edge=max(edge,smoothstep(.03,.09,abs(q.z-s.z)*s.w*q.w)); edge=max(edge,s.w*q.w*smoothstep(.35,.7,1.-dot(n,m))); }
  float ink=0.;
  if(s.w>0.){
    /* Neighbours on the same face give the slope; across an edge they don't. */
    vec4 x=texelFetch(surface,c+ivec2(1,0),0),y=texelFetch(surface,c+ivec2(0,1),0);
    vec3 nx=texelFetch(facing,c+ivec2(1,0),0).xyz,ny=texelFetch(facing,c+ivec2(0,1),0).xyz;
    vec4 x2=texelFetch(surface,c-ivec2(1,0),0),y2=texelFetch(surface,c-ivec2(0,1),0);
    float gx=min(abs(x.y-s.y),abs(x2.y-s.y)),gy=min(abs(y.y-s.y),abs(y2.y-s.y));
    float w=clamp(length(vec2(gx,gy)),.02,.5);
    float f=abs(fract(s.y)-.5)*2.; float width=pow(s.x,1.15)*.98;
    ink=1.-smoothstep(width-w*1.1,width+w*1.1,f);
    ink*=smoothstep(.02,.12,s.x);
  }
  float v=max(ink*mix(.62,1.,s.x),edge*(s.w>0.?.55+.45*s.x:.5));
  color=vec4(vec3(v)*vec3(.957,.957,.957),v);
}`
