// Movimiento de todo el sitio. En el HTML basta con marcar:
//   data-entra   aparece al llegar con el scroll (de empañado a nítido); data-entra="cae" cae como un cubo
//   data-avance  recibe --p de 0 a 1 mientras cruza la pantalla
//   data-ruta    además mueve el camión por el camino (Ruta.astro)
const raiz = document.documentElement;
raiz.dataset.anima = ''; // avisa al respaldo de Base.astro que este archivo cargó
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

const entran = document.querySelectorAll<HTMLElement>('[data-entra]');
if (quieto) entran.forEach((e) => e.classList.add('ya'));
else {
  // el margen de arriba, enorme, muestra también lo que se saltó al bajar rápido
  const io = new IntersectionObserver((lista) => {
    lista
      .filter((e) => e.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
      .forEach((e, i) => {
        const el = e.target as HTMLElement;
        el.style.setProperty('--i', String(Math.min(i, 6)));
        el.classList.add('ya');
        io.unobserve(el);
      });
  }, { rootMargin: '99999px 0px -9% 0px', threshold: 0.06 });
  entran.forEach((e) => io.observe(e));
}

const avances = [...document.querySelectorAll<HTMLElement>('[data-avance]')];
const camino = document.querySelector<SVGPathElement>('[data-ruta] .camino');
const camion = document.querySelector<SVGGElement>('[data-ruta] .camion');
const largo = camino?.getTotalLength() ?? 0;
const portada = document.querySelector<HTMLElement>('.con-foto');

const mide = () => {
  const H = innerHeight;
  for (const el of avances) {
    const c = el.getBoundingClientRect();
    if (c.bottom < -H || c.top > H * 2) continue;
    // 0 cuando asoma por abajo, 1 cuando su final pasa la mitad de la pantalla
    const p = quieto ? 1 : Math.min(Math.max((H * 0.82 - c.top) / (c.height + H * 0.34), 0), 1);
    el.style.setProperty('--p', p.toFixed(4));
    if (camino && camion && el.hasAttribute('data-ruta')) {
      const d = largo * p, a = camino.getPointAtLength(Math.max(d - 6, 0)), b = camino.getPointAtLength(Math.min(d + 6, largo)), m = camino.getPointAtLength(d);
      camion.setAttribute('transform', `translate(${m.x.toFixed(1)} ${m.y.toFixed(1)}) rotate(${((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 180).toFixed(1)})`);
    }
  }
  if (portada && !quieto && scrollY < H * 1.2) portada.style.setProperty('--y', `${(scrollY * 0.22).toFixed(1)}px`);
};
let pedido = 0;
const pide = () => { pedido ||= requestAnimationFrame(() => { pedido = 0; mide(); }); };
addEventListener('scroll', pide, { passive: true });
addEventListener('resize', pide);
mide();
