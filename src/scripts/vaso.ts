// El vaso que se llena al bajar: cuadros ya rendidos (public/vaso) que avanzan con el scroll.
// Si el navegador no abre AVIF o la conexión es lenta, queda la foto del vaso servido.
const N = 80;
// tramo del recorrido -> cuadro: caen los cubos, se sirve el trago, transpira el vidrio
const TRAMOS = [[0, 0], [0.5, 46], [0.84, 68], [1, N - 1]];

export function vaso(seccion: HTMLElement) {
  const lienzo = seccion.querySelector('canvas')!, cx = lienzo.getContext('2d', { alpha: false })!;
  const chico = matchMedia('(max-width: 900px)').matches, [w, h] = chico ? [480, 600] : [720, 900];
  lienzo.width = w; lienzo.height = h;
  const cuadros: (HTMLImageElement | undefined)[] = Array(N);
  // de lo grueso a lo fino: con los primeros ya se mueve y el resto lo va suavizando
  const orden = [0, N - 1];
  for (const p of [16, 8, 4, 2, 1]) for (let f = 0; f < N; f += p) if (!orden.includes(f)) orden.push(f);
  let siguiente = 0, listos = 0, visible = false, valor = -1, previo = 0, corre = false, pintado = '';

  const cerca = (f: number) => { for (let d = 0; d < N; d++) { if (cuadros[f - d]) return f - d; if (cuadros[f + d]) return f + d; } return -1; };
  const meta = () => {
    const c = seccion.getBoundingClientRect(), H = innerHeight;
    // parte cuando la sección va en la mitad de la pantalla y termina con la última razón a la vista
    const p = Math.min(Math.max((H * 0.5 - c.top) / (c.height - H * (chico ? 0.46 : 0.62)), 0), 1);
    const k = Math.max(TRAMOS.findIndex(([q]) => p <= q), 1), [p0, f0] = TRAMOS[k - 1], [p1, f1] = TRAMOS[k];
    return f0 + ((p - p0) / (p1 - p0)) * (f1 - f0);
  };
  const dibuja = () => {
    const a = cerca(Math.floor(valor)), b = cerca(Math.min(Math.floor(valor) + 1, N - 1));
    if (a < 0) return;
    const mezcla = b === a + 1 ? Math.round((valor - a) * 20) / 20 : 0, clave = `${a}|${b}|${mezcla}`;
    if (clave === pintado) return;
    pintado = clave;
    cx.globalAlpha = 1; cx.drawImage(cuadros[a]!, 0, 0, w, h);
    if (mezcla > 0) { cx.globalAlpha = mezcla; cx.drawImage(cuadros[b]!, 0, 0, w, h); }
  };
  const ciclo = (t: number) => {
    const dt = Math.min((t - previo) / 1000, 0.05), m = meta(); previo = t;
    if (valor < 0) valor = m;
    valor += (m - valor) * (1 - Math.exp(-dt * 11));
    if (Math.abs(m - valor) < 0.02) valor = m;
    dibuja();
    if (visible && valor !== m) requestAnimationFrame(ciclo); else corre = false;
  };
  const anda = () => { if (!corre && visible && listos > 5) { corre = true; previo = performance.now(); requestAnimationFrame(ciclo); } };

  const carga = async (): Promise<void> => {
    const f = orden[siguiente++];
    if (f === undefined) return;
    const i = new Image();
    i.src = `/vaso/${chico ? 'm' : 'd'}-${String(f).padStart(2, '0')}.avif`;
    await i.decode();
    cuadros[f] = i;
    if (++listos === 6) seccion.classList.add('con-cuadros');
    pintado = ''; anda();
    return carga();
  };
  Promise.all(Array.from({ length: 6 }, carga)).catch(() => {}); // sin AVIF: se queda la foto
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; anda(); }).observe(seccion);
  addEventListener('scroll', anda, { passive: true });
  addEventListener('resize', anda);
}
