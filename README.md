# Hielo Andino — fabricadehielos.cl

Sitio estático en Astro, desplegado en Vercel. Tres páginas:

- **Inicio** (`/`): productos, el vaso que se llena, cotizador, despacho y mapa.
- **Ñuñoa y alrededores** (`/hielo-en-nunoa`): para ir a comprar a Garibaldi 1553.
- **Algarrobo y El Quisco** (`/hielo-en-algarrobo`): para negocios de la costa.

Además, `/privacidad`, porque el sitio usa la medición de Google.

```bash
npm install
npm run dev      # desarrollo
npm run build    # genera dist/
node scripts/make-assets.mjs   # regenera iconos
```

## Imágenes
Las fotos de `src/assets/` son del cliente, corregidas de luz y color. Astro genera las versiones AVIF/WebP por tamaño al compilar.
La imagen para compartir es `public/compartir-hielo-andino.jpg`.

`microcubo-contraste.webp` es la foto `microcubo.webp` con más contraste. `tubo.webp` y el vaso son imágenes 3D, no fotos.

## Movimiento
- **Entradas al bajar:** basta con poner `data-entra` en el HTML (o `data-entra="cae"` para que caiga como un cubo). Lo maneja `src/scripts/anima.ts`.
- **Portada empañada:** `src/components/Vidrio.astro`. En el inicio, además, hay gotas que corren y se puede limpiar con el dedo o el mouse (`src/scripts/condensacion.ts`).
- **Vaso que se llena:** `src/components/Vaso.astro` y `src/scripts/vaso.ts`. Son 80 cuadros en `public/vaso` (`d-` computador, `m-` celular) que avanzan con el scroll.
- **Camión a la costa:** `src/components/Ruta.astro`.

Las dos páginas de zona llevan solo las entradas y la portada que se desempaña, para que carguen rápido. Con "reducir movimiento" o ahorro de datos activado se muestran fotos fijas, y sin JavaScript se ve todo el contenido.

Para rehacer el vaso (por ejemplo, con otra bebida: `BEBIDA` en `render.py`):

```bash
python scripts/vaso/fisica.py 23 poses.json
python scripts/vaso/render.py poses.json cuadros
node scripts/vaso/codifica.mjs cuadros
```

## Dónde caen los anuncios de Google Ads
Los anuncios conservan sus direcciones originales. Las que ya no tienen página propia redirigen (`vercel.json`) y mantienen el identificador del clic, así la conversión se sigue contando:

| Dirección del anuncio | Dónde cae |
|---|---|
| `/hielo-en-nunoa`, `/hielo-en-algarrobo` | La misma página |
| `/hielo-para-negocios`, `-restaurantes`, `-hoteles`, `-minimarkets`, `-eventos` | Inicio, con el título de ese anuncio (`/?para=hoteles`) |
| `/hielo-en-el-quisco` | `/hielo-en-algarrobo` |
| `/hielo-en-cubos`, `/hielo-en-tubo`, `/hielo-frappe` | Inicio, en los productos |
| `/contacto` | Inicio, en el cotizador |

Las cuatro últimas direcciones son los enlaces adicionales, iguales en las tres campañas. Google agrega el número de campaña a cada clic (`gad_campaignid`): los de Garibaldi (24677045227) caen en `/hielo-en-nunoa` y los de la costa (24677046886) en `/hielo-en-algarrobo`. Los demás, en el inicio.

Los títulos por anuncio están en `ANUNCIOS` (`src/config/site.ts`). Las redirecciones son temporales a propósito: esas direcciones se pueden volver a usar.

## Medición
Tag Manager `GTM-532ZZ4L2` incluye la etiqueta base de Google Ads. El sitio envía al `dataLayer`:
- `cotizar_whatsapp`: clic en WhatsApp o envío del cotizador
- `llamar`: clic en un teléfono
- `como_llegar`: clic en la ruta del mapa

Cada evento incluye `cta_ubicacion` y `cta_pagina`. Los tres se envían a Google Ads como conversiones (Tag Manager, versión 2, 25-12-2026).

## Pendientes
- Foto real del hielo en tubo (hoy es la imagen 3D `src/assets/tubo.webp`) y una más nítida del microcubo.
- Logo oficial en vector (el actual se extrajo de un JPG de 385 px).
- Precios (hoy se cotiza por WhatsApp).
