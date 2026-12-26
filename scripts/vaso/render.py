# Dibuja los cuadros del vaso (trazado de rayos en la GPU, dentro de Chromium). Necesita: pip install playwright
# Uso: python render.py <poses.json> <carpeta> [cuadros: 0-79 o 3,8,12] [ancho] [alto] [muestras]
# Si Playwright no encuentra su navegador, indicar uno con la variable de entorno CHROME.
import base64, json, os, pathlib, sys, time
from playwright.sync_api import sync_playwright

AQUI = pathlib.Path(__file__).resolve().parent
BEBIDA = [.13, 1.5, 4.8]  # cuanto rojo, verde y azul absorbe la bebida: de aqui sale su color dorado
EXPOSICION, FILTRO = 1.08, .55

poses, salida = json.load(open(sys.argv[1])), pathlib.Path(sys.argv[2])
rango = sys.argv[3] if len(sys.argv) > 3 else '0-79'
cuadros = range(int(rango.split('-')[0]), int(rango.split('-')[1]) + 1) if '-' in rango else [int(x) for x in rango.split(',')]
w, h, muestras = [int(x) for x in sys.argv[4:7]] if len(sys.argv) > 6 else (720, 900, 124)
salida.mkdir(parents=True, exist_ok=True)


def suave(a, b, x):
    x = min(max((x - a) / (b - a), 0), 1)
    return x * x * (3 - 2 * x)


def escena(f):
    fr = poses['frames'][f]
    a, b = fr['a'], fr['b']
    # el chorro toca el vaso entre los cuadros 44 y 47 y se corta entre 66 y 70
    frente = 3.2 - 3.1 * min(max((f - 45) / 4, 0), 1) ** 1.5
    cola = -1 if f < 46 else 4.0 if f < 67 else 4.0 - 3.6 * ((f - 66) / 4) ** 1.4
    return dict(
        q0=[x for p in a for x in p[3:]], q1=[x for p in b for x in p[3:]], p0=[x for p in a for x in p[:3]], p1=[x for p in b for x in p[:3]], half=poses['half'],
        uLv0=fr['n0'] if f >= 47 else .10, uLv1=fr['n1'] if f >= 47 else .10, uCond=suave(54, 79, f), uCae=frente, uCola=cola,
        uOnda=suave(47, 50, f) * (1 - .8 * suave(67, 79, f)), uSem=f, uLuz=suave(46, 66, f), abs=BEBIDA)


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME'), args=['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--disable-gpu-watchdog'])
    pg = b.new_page()
    pg.on('pageerror', lambda e: print('ERROR', str(e)[:900]))
    pg.goto((AQUI / 'render.html').as_uri())
    pg.evaluate('([f, w, h]) => init(f, w, h)', [(AQUI / 'escena.glsl').read_text(encoding='utf8'), w, h])
    for f in cuadros:
        t = time.time()
        pg.evaluate('u => cuadro(u)', escena(f))
        n = 0
        while n < muestras // 2:
            n = pg.evaluate('n => pasos(n)', min(3, muestras // 2 - n))
        png = pg.evaluate('([e, k]) => foto(e, k)', [EXPOSICION, FILTRO])
        (salida / f'v-{f:02d}.png').write_bytes(base64.b64decode(png.split(',')[1]))
        print('cuadro', f, round(time.time() - t, 1), 's', flush=True)
    b.close()
