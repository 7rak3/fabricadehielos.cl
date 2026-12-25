# Fábrica de Hielos — fabricadehielos.cl

Sitio web «Muy pronto» de **Fábrica de Hielos**: página estática (HTML + CSS + JS, sin dependencias ni build) desplegada en Vercel.

## Estructura

```
index.html            Landing principal (hero, formatos, usos, lanzamiento)
404.html              Página de error personalizada
css/styles.css        Estilos (variables, componentes, responsive)
js/main.js            Menú móvil, header con scroll, revelados y parallax sutil
assets/               Favicon SVG, iconos PNG, imagen Open Graph y fuentes locales (Sora + Inter)
scripts/make_assets.py  Genera iconos e imagen OG con Pillow (python scripts/make_assets.py)
robots.txt · sitemap.xml · site.webmanifest
vercel.json           Cabeceras de seguridad y caché
```

## Desarrollo local

No requiere build. Sirve la carpeta con cualquier servidor estático:

```bash
python -m http.server 8791
# abrir http://127.0.0.1:8791/
```

Las rutas del sitio son absolutas (`/css/...`, `/assets/...`), pensadas para servirse desde la raíz del dominio.

## Deploy

- **Automático:** cada push a `main` en GitHub (`7rak3/fabricadehielos.cl`) despliega a producción vía integración Git de Vercel.
- **Manual:** `vercel deploy --prod` desde esta carpeta (proyecto `fabricadehielos.cl` en el equipo `7rak3s-projects`).

## Dominio y DNS

- Dominio: `fabricadehielos.cl` (+ `www.fabricadehielos.cl` redirigido al apex).
- Nameservers en NIC Chile: `ns1.vercel-dns.com` y `ns2.vercel-dns.com` (la zona DNS queda administrada por Vercel).
- El dominio está asignado al proyecto `fabricadehielos.cl` en Vercel; los registros web (`A`/`CNAME`) los gestiona Vercel automáticamente.

## Editar el contenido

- Textos: `index.html`.
- Colores y tipografías: variables al inicio de `css/styles.css` (`:root`).
- Imagen para redes (1200×630) e iconos: editar `scripts/make_assets.py` y ejecutar `python scripts/make_assets.py`.
