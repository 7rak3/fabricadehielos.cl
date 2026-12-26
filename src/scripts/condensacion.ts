// Vidrio helado de la portada (WebGL2): la foto queda detrás de un vidrio empañado, las gotas
// condensan, se juntan y corren, y el dedo o el mouse lo limpia. Si algo falla, queda la foto sola.

type Gota = { x: number; y: number; r: number; v: number; crit: number; pausa: number; rastro: number; fase: number };

const RUIDO = `
float az(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ru(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(az(i),az(i+vec2(1,0)),f.x),mix(az(i+vec2(0,1)),az(i+vec2(1,1)),f.x),f.y);}`;
const CAB = '#version 300 es\nprecision highp float;out vec4 o;';
const V_PLENO = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
// Un sello por gota o pasada: centro y radio en px de pantalla
const V_SELLO = `#version 300 es
layout(location=0) in vec4 a;uniform vec2 uTam;out vec2 q;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;vec2 p=(a.xy+c*a.zw)/uTam*2.-1.;gl_Position=vec4(p.x,-p.y,0,1);}`;
// Gota: normal en RG, altura en B y cobertura en A. Al sumarse, las que se tocan se funden.
const F_GOTA = `${CAB}in vec2 q;
void main(){float d=length(q);if(d>1.)discard;vec2 n=q/.72;float l=length(n);if(l>1.)n/=l;float a=1.-d*d;o=vec4(vec3(n*.5+.5,sqrt(max(1.-dot(n,n),0.)))*a,a);}`;
const F_PASADA = `${CAB}in vec2 q;uniform float uF;void main(){o=vec4(smoothstep(1.,.45,length(q))*uF);}`;
const F_PLANO = `${CAB}uniform float uF;void main(){o=vec4(uF);}`;
const F_BORRAR = `${CAB}uniform sampler2D uA;uniform vec2 uD,uRes;uniform float uLod;
void main(){vec2 u=gl_FragCoord.xy/uRes;vec3 s=vec3(0);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);s+=textureLod(uA,u+uD*float(i),uLod).rgb*k;w+=k;}o=vec4(s/w,1);}`;
const F_VIDRIO = `${CAB}
uniform sampler2D uFoto,uBorr,uGota,uPerla,uLimpio;uniform vec2 uRes,uEsc,uPx;uniform float uDes,uBase,uAsp;uniform vec4 uZona;${RUIDO}
void main(){
  vec2 st=gl_FragCoord.xy/uRes,c=vec2(st.x,1.-st.y),uv=(c-.5)*uEsc+.5+vec2(0,uDes);
  vec4 g=texture(uGota,st),p=texture(uPerla,st);
  float ag=smoothstep(.40,.56,g.a),ap=smoothstep(.40,.60,p.a)*(1.-ag);
  float n=.6*ru(c*vec2(uAsp,1)*3.2)+.4*ru(c*vec2(uAsp,1)*9.);
  float z=length((c-uZona.xy)/uZona.zw);
  float limpio=max(texture(uLimpio,st).r,uBase*smoothstep(1.12,.66,z+(n-.5)*.55));
  float vaho=(1.-limpio)*(.80+.2*n);
  vec3 b=texture(uBorr,uv).rgb;
  vec3 niebla=b*.92+vec3(.045,.10,.15);niebla*=1.+(az(floor(gl_FragCoord.xy/1.5))-.5)*.05;
  vec3 f=mix(texture(uFoto,uv).rgb,niebla,vaho*.93);
  // sombra que deja la gota sobre el vidrio
  float so=max(smoothstep(.25,.6,texture(uGota,st+vec2(0,uPx.y*2.5)).a),.7*smoothstep(.3,.6,texture(uPerla,st+vec2(0,uPx.y*1.4)).a));
  f*=1.-.30*so;
  vec4 m=ag>.01?g:p;float cob=max(ag,ap);
  if(cob>.004){
    vec3 e=m.rgb/max(m.a,.001);vec2 k=e.rg*2.-1.;float h=e.b,l=min(length(k),1.);
    vec3 r=textureLod(uFoto,uv-k*vec2(.085,.12)*(.55+.45*h),ag>.01?1.2:2.2).rgb;
    r=r*1.18+vec3(.02,.045,.06);
    r*=1.-.70*smoothstep(.5,1.,l)*(1.-.7*smoothstep(.0,.9,k.y));
    vec3 N=normalize(vec3(k,h+.12));
    r+=vec3(.95,.98,1.)*pow(max(dot(N,normalize(vec3(-.46,-.62,.64))),0.),ag>.01?46.:20.)*(ag>.01?1.:.55);
    r+=vec3(.50,.80,1.)*.62*smoothstep(.30,.95,k.y)*smoothstep(1.02,.80,l);
    f=mix(f,r,cob);
  }
  o=vec4(f,1);
}`;

export async function condensar(hero: HTMLElement) {
  const lienzo = hero.querySelector<HTMLCanvasElement>('.gotas');
  const foto = hero.querySelector<HTMLImageElement>('.bg img, img.bg');
  if (!lienzo || !foto) return;
  await foto.decode();
  const gl = lienzo.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return;

  const movil = matchMedia('(max-width: 900px)').matches;
  const compila = (tipo: number, src: string) => { const s = gl.createShader(tipo)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const paralelo = gl.getExtension('KHR_parallel_shader_compile');
  // compila sin frenar la página: primero se piden todos los programas y después se espera a cada uno
  const programa = (v: string, f: string) => {
    const p = gl.createProgram()!;
    gl.attachShader(p, compila(gl.VERTEX_SHADER, v)); gl.attachShader(p, compila(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p);
    const cache: Record<string, WebGLUniformLocation | null> = {};
    const listo = async () => {
      while (paralelo && !gl.isContextLost() && !gl.getProgramParameter(p, paralelo.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 16));
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('vidrio');
    };
    return { listo, usa: () => gl.useProgram(p), u: (n: string) => (cache[n] ??= gl.getUniformLocation(p, n)) };
  };
  const programas = [[V_SELLO, F_GOTA], [V_SELLO, F_PASADA], [V_PLENO, F_PLANO], [V_PLENO, F_BORRAR], [V_PLENO, F_VIDRIO]].map(([v, f]) => programa(v, f));
  const [pGota, pPasada, pPlano, pBorrar, pVidrio] = programas;
  const imagen = await createImageBitmap(foto).catch(() => foto); // decodifica fuera del hilo principal
  for (const p of programas) await p.listo();

  const textura = (w: number, h: number) => {
    const t = gl.createTexture()!, f = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, f, w, h, borra: () => { gl.deleteTexture(t); gl.deleteFramebuffer(f); } };
  };
  type Capa = ReturnType<typeof textura>;
  const vao = gl.createVertexArray(), buf = gl.createBuffer(), datos = new Float32Array(4 * 6000);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, datos.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1);
  const liga = (u: number, t: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };
  const pleno = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  // La foto y su versión desenfocada
  const tFoto = gl.createTexture()!;
  let iw = 1, ih = 1, borrosa: Capa | undefined;
  const cargaFoto = (im: ImageBitmap | HTMLImageElement) => {
    iw = im === foto ? foto.naturalWidth : im.width; ih = im === foto ? foto.naturalHeight : im.height;
    liga(0, tFoto);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
    if (im !== foto) (im as ImageBitmap).close();
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const an = Math.round(100 * iw / ih), b1 = textura(an, 100), b2 = textura(an, 100);
    gl.viewport(0, 0, an, 100); pBorrar.usa(); gl.uniform2f(pBorrar.u('uRes'), an, 100); gl.uniform1i(pBorrar.u('uA'), 0);
    [[tFoto, b1, 1, 0, 3], [b1.t, b2, 0, 1, 0], [b2.t, b1, 1, 0, 0], [b1.t, b2, 0, 1, 0]].forEach(([de, a, dx, dy, lod]: any) => {
      liga(0, de); gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.uniform2f(pBorrar.u('uD'), dx / an, dy / 100); gl.uniform1f(pBorrar.u('uLod'), lod); pleno();
    });
    b1.borra(); borrosa?.borra(); borrosa = b2;
  };
  cargaFoto(imagen);

  let W = 0, H = 0, calidad = 1, cGota: Capa, cPerla: Capa, cLimpio: Capa;
  let gotas: Gota[] = [], celdas = new Uint8Array(0), nx = 0;
  const CEL = 26;
  // Zona que queda limpia para ver el hielo: a la derecha en pantallas anchas, abajo en celular
  const zona = movil ? [0.5, 0.84, 0.72, 0.25] : [0.79, 0.5, 0.31, 0.56];
  const dentroZona = (x: number, y: number) => Math.hypot((x / W - zona[0]) / zona[2], (y / H - zona[1]) / zona[3]);
  const azar = (a = 1, b = 0) => b + Math.random() * (a - b);

  const sellos = (lista: number[]) => {
    const n = Math.min(lista.length / 4, 6000);
    if (!n) return;
    datos.set(lista.length > datos.length ? lista.slice(0, datos.length) : lista);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, datos, 0, n * 4);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  };
  const pinta = (capa: Capa, lista: number[], modo: 'gota' | 'borra' | 'limpia', fuerza = 1) => {
    if (!lista.length) return;
    const p = modo === 'gota' ? pGota : pPasada;
    gl.bindFramebuffer(gl.FRAMEBUFFER, capa.f); gl.viewport(0, 0, capa.w, capa.h); p.usa();
    gl.uniform2f(p.u('uTam'), W, H); if (modo !== 'gota') gl.uniform1f(p.u('uF'), fuerza);
    gl.enable(gl.BLEND);
    if (modo === 'limpia') { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); }
    else gl.blendFunc(modo === 'gota' ? gl.ONE : gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    sellos(lista);
    gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
  };
  const perla = (lista: number[], x: number, y: number, r: number) => { const k = r / 0.72; lista.push(x, y, k * azar(1.12, 0.9), k * azar(1.18, 0.92)); };
  const cupo = (x: number, y: number) => (dentroZona(x, y) < 0.9 ? 1 : 3);

  const escala = () => {
    const esc = Math.min(devicePixelRatio || 1, movil ? 2 : 1.5, Math.sqrt((movil ? 9e5 : 1.9e6) / (W * H))) * calidad;
    lienzo.width = Math.round(W * esc); lienzo.height = Math.round(H * esc);
    const vieja = cPerla;
    cGota?.borra();
    cGota = textura(lienzo.width, lienzo.height); cPerla = textura(lienzo.width, lienzo.height);
    if (!vieja) return;
    // al cambiar la calidad, las gotitas que ya estaban se conservan
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, vieja.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, cPerla.f);
    gl.blitFramebuffer(0, 0, vieja.w, vieja.h, 0, 0, cPerla.w, cPerla.h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    vieja.borra();
  };
  const mide = () => {
    const c = hero.getBoundingClientRect();
    if (Math.abs(c.width - W) < 1 && Math.abs(c.height - H) < 90 && cGota) return; // la barra del celular no reinicia el vidrio
    W = c.width; H = c.height;
    escala();
    gl.bindFramebuffer(gl.FRAMEBUFFER, cPerla.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    cLimpio?.borra(); cLimpio = textura(Math.ceil(W / 3), Math.ceil(H / 3));
    nx = Math.ceil(W / CEL); const ny = Math.ceil(H / CEL);
    celdas = new Uint8Array(nx * ny);
    const l: number[] = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const n = cupo((i + 0.5) * CEL, (j + 0.5) * CEL);
      for (let k = 0; k < n; k++) perla(l, (i + azar()) * CEL, (j + azar()) * CEL, 0.9 + 3.6 * Math.random() ** 3);
      celdas[i + j * nx] = n;
    }
    for (let i = 0; i < l.length; i += datos.length) pinta(cPerla, l.slice(i, i + datos.length), 'gota');
    gotas = [];
    for (let i = 0, n = (W * H) / (movil ? 7600 : 10500); i < n; i++) nace(azar(W), azar(H), azar(8.5, 3.2));
  };
  const nace = (x: number, y: number, r: number, v = 0) => {
    if (gotas.length < (movil ? 90 : 190)) gotas.push({ x, y, r, v, crit: azar(12.5, 7.5), pausa: 0, rastro: 0, fase: azar(6.28) });
  };
  const vacia = (x: number, y: number) => { const i = Math.floor(x / CEL) + Math.floor(y / CEL) * nx; if (i >= 0 && i < celdas.length) celdas[i] = 0; };

  // Pasada del dedo: limpia el vaho, se lleva las gotas y deja caer algunas por el borde de abajo
  const limpia = (x0: number, y0: number, x1: number, y1: number, r: number) => {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / (r * 0.35))), l: number[] = [];
    for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n; l.push(x, y, r, r); vacia(x, y); }
    pinta(cLimpio, l, 'limpia'); pinta(cPerla, l, 'borra');
    gotas = gotas.filter((g) => Math.hypot(g.x - x1, g.y - y1) > r * 0.8);
    if (Math.random() < d / 130) nace(x1 + azar(r * 0.5, -r * 0.5), y1 + r * 0.85, azar(11, 7), 40);
  };
  let dedo: [number, number] | null = null;
  hero.addEventListener('pointermove', (e) => {
    const c = hero.getBoundingClientRect(), x = e.clientX - c.left, y = e.clientY - c.top;
    if (dedo && inicio > 1.9) limpia(dedo[0], dedo[1], x, y, movil ? 24 : 30);
    dedo = [x, y];
  }, { passive: true });
  const suelta = () => { dedo = null; };
  hero.addEventListener('pointerleave', suelta); hero.addEventListener('pointerup', suelta); hero.addEventListener('pointercancel', suelta);

  // Entrada: una mano limpia el vidrio en zigzag y aparece el hielo
  let inicio = 0;
  const mano = (t: number): [number, number] => {
    const [cx, cy, rx, ry] = zona, u = Math.min(Math.max(t, 0), 1), v = u * 3, k = Math.floor(v), f = v - k, s = f * f * (3 - 2 * f);
    const lado = k % 2 ? 1 - 2 * s : 2 * s - 1;
    return [(cx + rx * 0.86 * lado) * W, (cy + ry * 0.74 * (u * 2 - 1)) * H];
  };

  const mueve = (dt: number, empuje: number) => {
    const borra: number[] = [], limpio: number[] = [], nuevas: number[] = [];
    // las celdas vacías vuelven a condensar de a poco
    for (let k = 0; k < (movil ? 10 : 22); k++) {
      const i = Math.floor(Math.random() * celdas.length), x = ((i % nx) + azar()) * CEL, y = (Math.floor(i / nx) + azar()) * CEL;
      if (celdas[i] < cupo(x, y) && Math.random() < dt * 9) { celdas[i]++; perla(nuevas, x, y, 0.9 + 2.6 * Math.random() ** 2.6); }
    }
    if (Math.random() < dt * (movil ? 1.5 : 3)) { const x = azar(W), y = azar(H * 0.75); if (dentroZona(x, y) > 0.7 || Math.random() < 0.25) nace(x, y, 3.2); }
    for (const g of gotas) {
      if (g.r < g.crit) { g.r += dt * azar(0.6, 0.1); if (g.v < 1 && empuje < 60) continue; }
      g.pausa -= dt;
      if (g.pausa < -azar(3.5, 0.6)) g.pausa = azar(0.5, 0.05);
      const meta = g.pausa > 0 ? 4 : (g.r - 5.2) * 24 + empuje * (g.r / 12);
      g.v += (Math.max(meta, 0) - g.v) * Math.min(dt * 3.2, 1);
      const paso = g.v * dt, y0 = g.y;
      g.fase += paso * 0.045; g.x += Math.sin(g.fase) * paso * 0.10; g.y += paso; g.rastro -= paso;
      if (paso > 0.05) {
        for (let y = y0; y <= g.y + 0.1; y += Math.max(g.r * 0.5, 2)) { borra.push(g.x, y, g.r * 1.25, g.r * 1.25); vacia(g.x, y); }
        limpio.push(g.x, g.y - g.r * 0.3, g.r * 1.05, g.r * 1.3);
        if (g.rastro < 0) { g.rastro = azar(40, 15); perla(nuevas, g.x + azar(1.2, -1.2), g.y - g.r * 1.9, g.r * azar(0.34, 0.16)); g.r -= 0.07; }
      }
    }
    // las que se tocan se juntan
    for (let i = 0; i < gotas.length; i++) for (let j = i + 1; j < gotas.length; j++) {
      const a = gotas[i], b = gotas[j], d = (a.r + b.r) * 0.86;
      if (Math.abs(a.x - b.x) < d && Math.abs(a.y - b.y) < d && Math.hypot(a.x - b.x, a.y - b.y) < d) {
        const [g, c] = a.r > b.r ? [a, b] : [b, a];
        g.r = Math.min(Math.cbrt(g.r ** 3 + c.r ** 3), 17); g.v = Math.max(g.v, c.v) + 8; c.r = 0;
      }
    }
    gotas = gotas.filter((g) => g.r > 1.5 && g.y < H + 30);
    pinta(cPerla, borra, 'borra'); pinta(cLimpio, limpio, 'limpia', 0.85); pinta(cPerla, nuevas, 'gota');
  };

  let des = 0, reVaho = 0;
  const dibuja = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, cGota.f); gl.viewport(0, 0, cGota.w, cGota.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const l: number[] = [];
    for (const g of gotas) {
      const k = g.r / 0.72, e = Math.min(g.v / 260, 0.45);
      if (e > 0.06) l.push(g.x, g.y - g.r * (0.7 + e * 1.6), k * 0.62, k * (0.8 + e)); // cola
      l.push(g.x, g.y, k * (1 - e * 0.12), k * (1.04 + e * 0.35));
    }
    pinta(cGota, l, 'gota');
    const s = Math.max(W / iw, H / ih);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, lienzo.width, lienzo.height); pVidrio.usa();
    [tFoto, borrosa!.t, cGota.t, cPerla.t, cLimpio.t].forEach((t, i) => liga(i, t));
    ['uFoto', 'uBorr', 'uGota', 'uPerla', 'uLimpio'].forEach((n, i) => gl.uniform1i(pVidrio.u(n), i));
    gl.uniform2f(pVidrio.u('uRes'), lienzo.width, lienzo.height); gl.uniform2f(pVidrio.u('uPx'), 1 / W, 1 / H);
    gl.uniform2f(pVidrio.u('uEsc'), W / (iw * s), H / (ih * s)); gl.uniform1f(pVidrio.u('uDes'), -des / (ih * s));
    gl.uniform1f(pVidrio.u('uAsp'), W / H); gl.uniform4f(pVidrio.u('uZona'), zona[0], zona[1], zona[2], zona[3]);
    gl.uniform1f(pVidrio.u('uBase'), Math.min(Math.max((inicio - 0.5) / 1.9, 0), 1));
    pleno();
  };

  let visible = true, previo = 0, antesY = scrollY, empuje = 0, tiempo = -700, lentos = 0, cuadros = 0, subidas = 0, vivo = true, marca: [number, number] | null = null;
  const minimo = movil ? 30 : 13; // tope de cuadros por segundo: 33 en celular, 75 en escritorio
  const ciclo = (t: number) => {
    if (!vivo || !visible || document.hidden) { previo = 0; return; }
    requestAnimationFrame(ciclo);
    const ms = previo ? t - previo : 16;
    if (previo && ms < minimo) return;
    previo = t;
    const dt = Math.min(ms / 1000, 0.05), y = scrollY;
    empuje += (Math.min(Math.abs(y - antesY) / dt, 1400) * 0.22 - empuje) * 0.12; antesY = y;
    des = Math.min(y, H) * 0.22; // mismo desplazamiento que la foto en global.css
    if (inicio < 6) {
      inicio += dt;
      const u = (inicio - 0.45) / 1.35;
      if (u > 0 && u < 1.05) { const p = mano(u), r = Math.min(H * 0.21, W * 0.2, 165); if (marca) limpia(marca[0], marca[1], p[0], p[1], r); marca = p; }
    }
    if ((reVaho += dt) > 0.12) { // el vaho vuelve de a poco
      reVaho = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, cLimpio.f); gl.viewport(0, 0, cLimpio.w, cLimpio.h); pPlano.usa(); gl.uniform1f(pPlano.u('uF'), 1.01 / 255);
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); pleno(); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
    }
    mueve(dt, empuje); dibuja();
    // Cada 2,5 s revisa cómo va el equipo: si más de la mitad de los cuadros son lentos, baja la resolución; si se recupera,
    // la sube; si ni así da, deja el vidrio quieto y nítido. 30 por segundo parejos (ahorro de batería) no es lento.
    if ((tiempo += Math.min(ms, 200)) < 0) return;
    cuadros++;
    if (ms > 45) lentos++;
    if (tiempo < 2500) return;
    const malos = lentos / cuadros;
    if (malos > 0.5) {
      if (calidad < 0.6) { vivo = false; calidad = 1; } else calidad *= 0.7;
      escala(); dibuja();
    } else if (malos < 0.05 && calidad < 1 && subidas < 3) { subidas++; calidad = Math.min(calidad / 0.7, 1); escala(); dibuja(); }
    tiempo = 0; cuadros = 0; lentos = 0;
  };

  mide(); dibuja();
  hero.classList.add('con-vidrio');
  requestAnimationFrame(ciclo);
  const sigue = () => { if (vivo && visible && !document.hidden && !previo) requestAnimationFrame(ciclo); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sigue(); }).observe(hero);
  document.addEventListener('visibilitychange', sigue);
  let espera = 0;
  addEventListener('resize', () => { clearTimeout(espera); espera = window.setTimeout(() => { mide(); dibuja(); }, 180); });
  // al girar el celular el navegador cambia la foto recortada por la completa (Vidrio.astro)
  foto.addEventListener('load', async () => { cargaFoto(await createImageBitmap(foto).catch(() => foto)); dibuja(); });
  lienzo.addEventListener('webglcontextlost', () => { vivo = false; hero.classList.remove('con-vidrio'); });
}
