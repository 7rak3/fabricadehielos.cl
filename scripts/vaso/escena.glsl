#version 300 es
precision highp float; precision highp int;
out vec4 O;
uniform sampler2D uPrev; uniform vec2 uRes; uniform int uIt;
uniform vec4 uQ0[10], uQ1[10]; uniform vec3 uP0[10], uP1[10]; uniform float uHalf[10];
uniform float uLv0, uLv1, uCond, uCae, uCola, uOnda; // nivel, condensacion, frente y cola del chorro, oleaje
uniform vec3 uAbs; uniform float uSem, uLuz; uniform highp sampler3D uDen, uRug;
#define N 10
#define AIR 0
#define GLA 1
#define LIQ 2
#define ICE 3
const float H=1.5, RB=.50, RT=.58, WA=.045, BA=.16;
uvec4 st;
uint pcg(){ st.x = st.x*747796405u + 2891336453u + st.y; uint w = ((st.x>>((st.x>>28u)+4u))^st.x)*277803737u; return (w>>22u)^w; }
float rnd(){ return float(pcg()>>8u)/16777216.; }
mat3 R[10]; vec3 C[10]; float gLv, gA, mesa;
mat3 q2m(vec4 q){ q=normalize(q); float x=q.x,y=q.y,z=q.z,w=q.w;
  // traspuesta: mundo -> cubo
  return mat3(1.-2.*(y*y+z*z), 2.*(x*y-z*w), 2.*(x*z+y*w), 2.*(x*y+z*w), 1.-2.*(x*x+z*z), 2.*(y*z-x*w), 2.*(x*z-y*w), 2.*(y*z+x*w), 1.-2.*(x*x+y*y)); }
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return .5*vn(p)+.27*vn(p*2.1+7.)+.15*vn(p*4.3+3.)+.08*vn(p*8.7); }
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float trap(vec2 p,float r1,float r2,float he){ vec2 k1=vec2(r2,he),k2=vec2(r2-r1,2.*he);
  vec2 ca=vec2(p.x-min(p.x,(p.y<0.)?r1:r2),abs(p.y)-he); vec2 cb=p-k1+k2*clamp(dot(k1-p,k2)/dot(k2,k2),0.,1.);
  float s=(cb.x<0.&&ca.y<0.)?-1.:1.; return s*sqrt(min(dot(ca,ca),dot(cb,cb))); }
float rinY(float y){ return RB+(RT-RB)*y/H-WA; }
float dentro(vec3 p){ float r=length(p.xz); float y0=BA+.03*(1.-r*r/.2), y1=H+.6; const float q=.07;
  return trap(vec2(r,p.y-(y0+y1)*.5),rinY(BA)-q,rinY(H+.6)-q,(y1-y0)*.5-q)-q; }
float sdG(vec3 p){ const float q=.035; float o=trap(vec2(length(p.xz),p.y-H*.5-.004),RB-q,RT-q,H*.5-q)-q; return smax(o,-dentro(p),.03); }
float cubo(vec3 q,float h){ q.xz*=1.+.16*(q.y/h)*.5; const float r=.062; vec3 d=abs(q)-(h-r);
  float s=length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.)-r;
  return smax(s, .30*h/.2-length(q-vec3(0,h*2.28,0)), .05)*.93; }
int cl[10]; int cn=0; int kk=0;
void cand(vec3 o,vec3 d){ cn=0; for(int i=0;i<N;i++){ vec3 e=C[i]-o; float b=max(dot(e,d),0.), r=uHalf[i]*1.80; if(dot(e,e)-b*b<r*r){ cl[cn]=i; cn++; } } }
float sd1(vec3 p,int i){ return cubo(R[i]*(p-C[i]),uHalf[i]); }
float sdI(vec3 p){ float d=1e5; for(int j=0;j<cn;j++){ int i=cl[j]; float b=length(p-C[i])-uHalf[i]*1.74; if(b<d) d=min(d,sd1(p,i)); } return d; }
float sdL(vec3 p){ float r=length(p.xz); float h=gLv+.022*exp(-max(rinY(p.y)-r,0.)/.028)+uOnda*(.010*sin(p.x*17.+p.z*9.)+.008*sin(p.z*23.-p.x*11.));
  float d=max(dentro(p)-.02,p.y-h);
  if(uCola>gLv){ vec2 c=vec2(.17,-.20)+.007*vec2(sin(p.y*3.1),cos(p.y*3.7)); float s=length(p.xz-c)-(.021+.009*clamp(p.y-1.3,0.,1.)+.0016*sin(p.y*19.)); s=max(s,max(uCae-p.y,p.y-uCola)); s*=.85; d=(uCae<=gLv+.05)?smin(d,s,.09):min(d,s); }
  return d; }
int med(vec3 p){ for(int j=0;j<cn;j++){ int i=cl[j]; if(sd1(p,i)<0.){ kk=i; return ICE; } } if(sdG(p)<0.) return GLA; if(sdL(p)<0.) return LIQ; return AIR; }
float ior(int m){ return m==AIR?1.:m==GLA?1.5:m==LIQ?1.34:1.42; }
// nubes, grietas y burbujas dentro del hielo (textura precalculada, 8 variantes por simetria)
float dens(vec3 p,int k){ vec3 q=R[k]*(p-C[k])/uHalf[k]; q*=vec3(float(k&1)*2.-1.,float((k>>1)&1)*2.-1.,float((k>>2)&1)*2.-1.); if((k&1)==1) q=q.zxy; return texture(uDen,q*.5+.5).r*6.5; }
vec3 grad(vec3 p,int w,int k){ const vec2 e=vec2(1.,-1.); const float h=.0012; vec3 n=vec3(0);
  for(int i=0;i<4;i++){ vec3 q=i==0?e.xyy:i==1?e.yyx:i==2?e.yxy:e.xxx; vec3 a=p+q*h; float d=w==ICE?sd1(a,k):w==GLA?sdG(a):sdL(a); n+=q*d; } return normalize(n); }
// gotas en la pared exterior
vec3 gotas(vec3 p,vec3 n){ float a=atan(p.x,p.z); vec2 uv=vec2(a*.54,p.y); vec3 t=normalize(vec3(cos(a),0,-sin(a))), b=vec3(0,1,0); vec2 g=vec2(0); float cu=0.;
  float zona=smoothstep(gLv+.16,gLv-.05,p.y)*smoothstep(.02,.10,p.y);
  for(int l=0;l<3;l++){ float s=l==0?15.:l==1?33.:70.; float pr=l==0?.42:l==1?.62:.8; vec2 c=floor(uv*s);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ vec2 k=c+vec2(i,j); vec2 r=h22(k+float(l)*31.7); vec2 r2=h22(k*1.7+float(l)*11.+3.);
      if(r2.x>pr) continue; float ra=(.20+.30*r2.y)*smoothstep(r2.x/pr*.75,r2.x/pr*.75+.25,uCond*zona); if(ra<.02) continue;
      vec2 d=(uv*s-k-.5-(r-.5)*.7); d.y*=.86+.1*r.x; float m=dot(d,d); if(m<ra*ra){ float z=sqrt(max(ra*ra-m,.0001)); g=d/(z+.35*ra)*.85; cu=1.; } } if(cu>0.) break; }
  if(cu<.5 && rnd()<.55*uCond*zona){ float r=sqrt(-2.*log(max(rnd(),1e-5)))*.10,f=6.2832*rnd(); g=r*vec2(cos(f),sin(f)); }
  return normalize(n+t*g.x+b*g.y); }
float caja(vec2 p,vec2 h,float s){ vec2 d=abs(p)-h; return smoothstep(s,-s,max(d.x,d.y)); }
vec3 luz(vec3 o,vec3 d,vec3 c,vec3 u,vec3 v,vec2 h,float s,vec3 e){ vec3 n=normalize(cross(u,v)); float k=dot(d,n); float t=dot(c-o,n)/k; if(t<0.) return vec3(0); vec3 q=o+d*t-c; return e*caja(vec2(dot(q,u),dot(q,v)),h,s); }
vec3 fondo(vec3 d){ return mix(vec3(.0022,.0075,.018),vec3(.004,.016,.038),smoothstep(-.3,.6,d.y)); }
vec3 env(vec3 o,vec3 d,float gl){ vec3 c=fondo(d);
  // resplandor azul detras del vaso
  if(d.z<0.){ float t=(-3.2-o.z)/d.z; vec2 q=(o+d*t).xy-vec2(0.,.62); float r2=dot(q*vec2(1.1,.8),q); c+=gl*(mix(vec3(.06,.27,.56),vec3(.12,.19,.42),uLuz)*1.15*exp(-r2/1.9)+mix(vec3(.50,.72,.92)*.85,vec3(1.62,1.30,.98)*1.20,uLuz)*exp(-r2/.72)); }
  c+=luz(o,d,vec3(-2.5,1.7,-1.9),normalize(vec3(.62,0,-.78)),vec3(0,1,0),vec2(.62,1.55),.10,vec3(7.6,8.6,9.6));
  c+=luz(o,d,vec3(2.7,1.5,-1.1),normalize(vec3(.38,0,.92)),vec3(0,1,0),vec2(.34,1.5),.06,vec3(8.2,9.2,10.));
  c+=luz(o,d,vec3(0.,4.2,-.4),vec3(1,0,0),vec3(0,0,1),vec2(1.5,1.1),.35,vec3(4.2,4.8,5.4));
  c+=luz(o,d,vec3(-2.2,1.5,3.4),normalize(vec3(.84,0,.54)),vec3(0,1,0),vec2(.22,1.1),.08,vec3(2.6,2.9,3.2));
  return c; }
vec3 coseno(vec3 n){ float a=6.2832*rnd(),z=2.*rnd()-1.; vec3 s=vec3(sqrt(max(1.-z*z,0.))*vec2(cos(a),sin(a)),z); return normalize(n+s*.999); }
bool cil(vec3 o,vec3 d,vec2 c,float r,float y0,float y1,out float t0){ vec2 e=o.xz-c; float a=dot(d.xz,d.xz),b=dot(e,d.xz),q=dot(e,e)-r*r,h=b*b-a*q; t0=0.; if(h<0.) return false; h=sqrt(h); float ta=(-b-h)/a,tb=(-b+h)/a; float u=(y0-o.y)/d.y,v=(y1-o.y)/d.y; ta=max(ta,min(u,v)); tb=min(tb,max(u,v)); t0=max(ta,0.); return tb>=t0; }
vec4 traza(vec3 o,vec3 d){ vec3 thr=vec3(1),L=vec3(0); int m=AIR,kc=0; float gl=1.; bool prim=true; gA=1.; mesa=1.; cand(o,d);
  for(int b=0;b<20;b++){ float t=0.,tc=1e9; int ev=0; vec3 p=o; const float SM=6.5; if(m==ICE) tc=-log(max(rnd(),1e-6))/SM;
    float tp=1e9; int m2=m; bool hg=true,hl=true;
    if(m==AIR){ if(d.y<0.) tp=-o.y/d.y; float a,c; hg=cil(o,d,vec2(0),RT+.01,-.01,H+.02,a); hl=uCola>0.&&cil(o,d,vec2(.17,-.20),.10,max(uCae,.0)-.02,uCola,c); if(!hg) a=1e9; if(!hl) c=1e9; hl=hl||hg;
      float tm=min(a,c); for(int j=0;j<cn;j++){ int i=cl[j]; tm=min(tm,max(dot(C[i]-o,d)-uHalf[i]*1.8,0.)); } if(min(tm,tp)>1e8) ev=-1; else if(tm>=tp){ t=tp; p=o+d*t; ev=3; } else t=tm; }
    if(ev==0) for(int i=0;i<130;i++){ p=o+d*t; float s;
      if(m==GLA) s=-sdG(p); else if(m==ICE) s=-sd1(p,kc); else { s=sdI(p); if(hg) s=min(s,sdG(p)); if(hl){ float l=sdL(p); s=min(s,m==LIQ?-l:l); } }
      if(s<.0009){ m2=med(p+d*.0026); if(m2!=m){ ev=1; break; } kc=kk; t+=.0028; continue; }
      if(m==ICE&&t+s*.9>=tc){ t=tc; p=o+d*t; if(rnd()*SM<dens(p,kc)){ ev=2; break; } tc=t-log(max(rnd(),1e-6))/SM; continue; }
      t+=s*.9; if(t>=tp){ t=tp; p=o+d*t; ev=3; break; } if(t>9.) break; }
    if(m==LIQ){ vec3 a=exp(-uAbs*t*(o.y>gLv+.04?3.:1.)); L+=thr*vec3(.95,.42,.07)*.16*uLuz*(1.-a)/max(uAbs,.01)*.55; thr*=a; } else if(m==ICE) thr*=exp(-vec3(.22,.07,.03)*t); else if(m==GLA) thr*=exp(-vec3(.35,.12,.16)*t);
    if(ev<=0){ if(prim) return vec4(0); L+=thr*env(o,d,gl)*(gl<.3?.35:1.); break; }
    if(ev==2){ float a=6.2832*rnd(); const float g=.35; float s=(1.-g*g)/(1.-g+2.*g*rnd()); float c=(1.+g*g-s*s)/(2.*g); vec3 u=normalize(abs(d.y)<.9?cross(d,vec3(0,1,0)):cross(d,vec3(1,0,0))),v=cross(d,u);
      float sn=sqrt(max(1.-c*c,0.)); d=normalize(d*c+u*sn*cos(a)+v*sn*sin(a)); o=p; thr*=vec3(.975,.99,1.); cand(o,d); }
    else if(ev==3){ float F=.05+.95*pow(1.-max(-d.y,0.),5.); float R0=length(p.xz); float fa=smoothstep(1.28,.50,R0);
      if(!prim&&p.z<-3.2){ L+=thr*env(o,d,gl); break; }
      if(prim){ gA=fa; mesa=.55; if(fa<.004) return vec4(0); }
      vec3 n=vec3(0,1,0); vec3 w=texture(uRug,p*.55).rgb; n.xz+=.05*w.xz*smoothstep(2.2,.7,R0);
      if(rnd()<F){ float r=.03*sqrt(-2.*log(max(rnd(),1e-5))),a=6.2832*rnd(); n.xz+=r*vec2(cos(a),sin(a)); n=normalize(n); d=reflect(d,n); if(d.y<0.) d.y=-d.y; }
      else { d=coseno(vec3(0,1,0)); thr*=vec3(.060,.070,.095); }
      gl=prim?.10:.85;
      o=p+vec3(0,.0015,0); m=AIR; cand(o,d); }
    else { gl=1.; int k=(m==ICE)?kc:kk; int w=(m==ICE||m2==ICE)?ICE:(m==GLA||m2==GLA)?GLA:LIQ; vec3 n=grad(p,w,k); vec3 ng=n; float i1=ior(m),i2=ior(m2);
      if(w==ICE){ vec3 q=R[k]*(p-C[k])*.95+float(k)*.37; vec3 e=texture(uRug,q).rgb+.35*texture(uRug,q*2.9).rgb; n=normalize(n+(e*R[k])*.20); }
      else if(w==GLA&&p.y>.03&&p.y<H-.04){ if(dentro(p)>.02){ if(uCond>0.) n=gotas(p,n); }
        else if((m==LIQ||m2==LIQ)&&p.y>BA+.05){ float a=atan(p.x,p.z); vec2 uv=vec2(a*.5,p.y)*46.; vec2 c=floor(uv),r=h22(c+5.),r2=h22(c*1.3+17.); vec2 e=uv-c-.5-(r-.5)*.6; float ra=.10+.16*r2.y; float q=dot(e,e); if(r2.x<.20&&q<ra*ra){ vec3 tt=normalize(vec3(cos(a),0,-sin(a))); vec2 g=e/sqrt(max(ra*ra-q,.0004)); n=normalize(n+tt*g.x+vec3(0,g.y,0)); if(m==LIQ) i1=1.; else i2=1.; } } }
      if(dot(ng,d)>0.){ n=-n; ng=-ng; } if(dot(n,d)>-.02) n=normalize(n-d*(dot(n,d)+.03));
      float e=i1/i2,c=-dot(n,d),q=1.-e*e*(1.-c*c); float F=1.; if(q>0.){ float ct=sqrt(q); float a=(i1*c-i2*ct)/(i1*c+i2*ct),z=(i1*ct-i2*c)/(i1*ct+i2*c); F=.5*(a*a+z*z); }
      if(rnd()<F){ d=reflect(d,n); if(dot(d,ng)<0.) d=normalize(d-2.*dot(d,ng)*ng); o=p+ng*.0028; }
      else { d=normalize(e*d+(e*c-sqrt(max(q,0.)))*n); if(dot(d,ng)>0.) d=normalize(d-2.*dot(d,ng)*ng); o=p-ng*.0028; }
      cand(o,d); m=med(o); kc=kk; }
    prim=false; float q=max(thr.r,max(thr.g,thr.b)); if(b>4){ if(rnd()>q*1.1) break; thr/=min(q*1.1,1.); } }
  return vec4(min(L,vec3(6.)),mesa)*gA; }
void main(){ ivec2 px=ivec2(gl_FragCoord.xy); st=uvec4(uint(px.x)*1973u+uint(px.y)*9277u+uint(uIt)*26699u+uint(uSem*7919.),uint(px.x)*2u+1u,0,0); st.y=((uint(px.y)*4096u+uint(px.x))<<1u)|1u; pcg();pcg();
  float k=rnd(); gLv=mix(uLv0,uLv1,k); for(int i=0;i<N;i++){ C[i]=mix(uP0[i],uP1[i],k); vec4 b=uQ1[i]; if(dot(uQ0[i],b)<0.) b=-b; R[i]=q2m(mix(uQ0[i],b,k)); }
  vec2 j=vec2(rnd()+rnd(),rnd()+rnd())-1.; vec2 uv=(gl_FragCoord.xy+j*.85-.5*uRes)/uRes.y;
  vec3 ro=vec3(0.,1.95,6.2),ta=vec3(0.,.915,0.); vec3 f=normalize(ta-ro),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f); vec3 d=normalize(f*2.52+uv.x*r+uv.y*u);
  vec4 c=traza(ro,d); if(any(isnan(c))||any(isinf(c))) c=vec4(0);
  O=texelFetch(uPrev,px,0)+c; }
