# Caida de los cubos en el vaso: cuerpos rigidos por "shape matching" (posiciones). Guarda pose por cuadro y por obturador.
# Uso: python fisica.py <semilla> <salida.json>   (el sitio usa la semilla 23)
import json, sys, time
import numpy as np
rng = np.random.default_rng(int(sys.argv[1]) if len(sys.argv) > 1 else 7)
OUT = sys.argv[2] if len(sys.argv) > 2 else 'poses.json'
NF, SUB, IT = 80, 10, 5
H, RB, RT, WALL, BASE = 1.5, .50, .58, .045, .16
HALF, RP = .2, .05
N = 10
# puntos de superficie de un cubo (4x4x4 sin el interior)
g = np.linspace(-(HALF - RP), HALF - RP, 4)
P = np.array([(x, y, z) for x in g for y in g for z in g if max(abs(x), abs(y), abs(z)) > HALF - RP - 1e-6])
M = len(P)
sizes = 1 + rng.uniform(-.05, .04, N)
rest = P[None] * sizes[:, None, None]
def rotrand():
    q = rng.normal(size=4); q /= np.linalg.norm(q); w, x, y, z = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
G = .036                       # unidades por cuadro^2 (camara lenta)
libera = np.array([-7, -3, 2, 7, 11, 16, 20, 25, 29, 33])
lado = np.array([(-.16, .05), (.17, -.08), (-.05, -.17), (.12, .16), (-.17, .02), (.15, -.1), (-.08, .13), (.10, -.12), (-.12, -.04), (.05, .08)])
Y0, V0 = 2.75, -.10
x = np.zeros((N, M, 3)); v = np.zeros_like(x); activo = np.zeros(N, bool)
def nace(k):
    R = rotrand(); c = np.array([lado[k][0], Y0, lado[k][1]])
    r = rest[k] @ R.T
    x[k] = c + r; w = rng.normal(size=3) * .055
    v[k] = np.array([0, V0, 0]) + np.cross(w, r); activo[k] = True
def nivel(f):                  # altura del trago por cuadro
    a = np.clip((f - 47) / 21, 0, 1); a = a * a * (3 - 2 * a)
    return BASE + a * (1.20 - BASE)
own = np.repeat(np.arange(N), M)
def rin(y): return RB + (RT - RB) * np.clip(y / H, 0, 1.6) - WALL
def paso(f, dt):
    global x, v
    lv = nivel(f)
    xs = x[activo]; vs = v[activo]; rs = rest[activo]; n = len(xs)
    if n == 0: return
    sub = np.clip((lv - xs[..., 1]) / .05 + .5, 0, 1).mean(1)      # fraccion sumergida
    ac = -G * (1 - sub / .90)
    vs = vs.copy(); vs[..., 1] += (ac * dt)[:, None]
    vs *= (1 - .16 * sub * dt)[:, None, None]
    q = xs + vs * dt; o = np.repeat(np.arange(n), M); toca = np.zeros(n, bool)
    for _ in range(IT):
        flat = q.reshape(-1, 3); c = q.mean(1)
        corr = np.zeros_like(flat); cnt = np.zeros(len(flat))
        for i in range(n):
            for j in range(i + 1, n):
                if np.sum((c[i] - c[j]) ** 2) > .56: continue
                a, b = q[i], q[j]
                d = a[:, None] - b[None]; L = np.sqrt((d ** 2).sum(-1)) + 1e-9
                pen = 2 * RP - L; m = pen > 0
                if not m.any(): continue
                ii, jj = np.nonzero(m); s = (d[ii, jj] / L[ii, jj][:, None]) * (pen[ii, jj] * .5)[:, None]
                np.add.at(corr, i * M + ii, s); np.add.at(corr, j * M + jj, -s)
                np.add.at(cnt, i * M + ii, 1); np.add.at(cnt, j * M + jj, 1)
                toca[i] = toca[j] = True
        flat = flat + corr / np.maximum(cnt, 1)[:, None] * 1.3
        # vaso: solo empuja si el centro del cubo ya esta dentro del borde o cayendo hacia el
        r = np.hypot(flat[:, 0], flat[:, 2]); lim = rin(flat[:, 1]) - RP
        m = (r > lim) & (flat[:, 1] < H + .7)
        f_ = np.where(m, lim / np.maximum(r, 1e-9), 1); flat[:, 0] *= f_; flat[:, 2] *= f_
        dom = .03 * (1 - (np.hypot(flat[:, 0], flat[:, 2]) / .45) ** 2).clip(0)
        lo = BASE + dom + RP; m2 = flat[:, 1] < lo; flat[:, 1] = np.where(m2, lo, flat[:, 1])
        toca |= np.bincount(o, weights=(m | m2), minlength=n) > 0
        q = flat.reshape(n, M, 3); c = q.mean(1, keepdims=True)
        A = np.einsum('kmi,kmj->kij', q - c, rs)
        U, _, Vt = np.linalg.svd(A); D = np.ones((n, 3)); D[:, 2] = np.sign(np.linalg.det(U @ Vt))
        R = (U * D[:, None]) @ Vt
        q = c + np.einsum('kij,kmj->kmi', R, rs)
    nv = (q - xs) / dt
    nv *= np.where(toca, 1 - .10 * dt, 1)[:, None, None]
    x[activo] = q; v[activo] = nv
def pose():
    res = []
    for k in range(N):
        if not activo[k]: res.append([0, 9, 0, 0, 0, 0, 1]); continue
        c = x[k].mean(0); U, _, Vt = np.linalg.svd((x[k] - c).T @ rest[k])
        D = np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))]); R = U @ D @ Vt
        t = np.trace(R)
        if t > 0: s = np.sqrt(t + 1) * 2; q = [(R[2,1]-R[1,2])/s, (R[0,2]-R[2,0])/s, (R[1,0]-R[0,1])/s, .25*s]
        else:
            i = int(np.argmax(np.diag(R))); j, l = (i+1) % 3, (i+2) % 3
            s = np.sqrt(R[i,i]-R[j,j]-R[l,l]+1) * 2; q = [0]*4
            q[i] = .25*s; q[3] = (R[l,j]-R[j,l])/s; q[j] = (R[j,i]+R[i,j])/s; q[l] = (R[l,i]+R[i,l])/s
        res.append([*c.tolist(), *[float(z) for z in q]])
    return res
t0 = time.time(); frames = []
for f in range(-7, NF):
    ini = None
    for s in range(SUB):
        ft = f + s / SUB
        for k in range(N):
            if not activo[k] and ft >= libera[k]: nace(k)
        if s == 0: ini = pose()
        if s == SUB // 2: med = pose()
        paso(ft, 1 / SUB)
    if f >= 0: frames.append({'a': ini, 'b': med, 'n0': nivel(f), 'n1': nivel(f + .5)})
json.dump({'N': N, 'half': (HALF * sizes).tolist(), 'frames': frames}, open(OUT, 'w'))
top = [max(p[1] for p in fr['a']) for fr in frames]
print('seg', round(time.time() - t0, 1), 'cuadros', len(frames))
for f in (0, 20, 40, 44, 60, 79): print(f, 'nivel', round(frames[f]['n0'], 2), 'alturas', [round(p[1], 2) for p in frames[f]['a']])
