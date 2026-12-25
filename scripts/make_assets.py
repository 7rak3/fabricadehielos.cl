"""Genera los recursos gráficos de Fábrica de Hielos (iconos + imagen Open Graph).

Uso:  python scripts/make_assets.py
Requiere Pillow (pip install pillow).
"""
from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
FONTS = ASSETS / "fonts"

SORA = FONTS / "sora-latin.woff2"
INTER = FONTS / "inter-latin.woff2"


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


def gradient(size, stops):
    """Gradiente diagonal suave con 2 o 3 colores. stops = [(pos, rgb), ...]."""
    w, h = size
    sw, sh = 96, max(2, round(96 * h / w))
    small = Image.new("RGB", (sw, sh))
    px = small.load()
    for y in range(sh):
        for x in range(sw):
            t = x / (sw - 1) * 0.45 + y / (sh - 1) * 0.55
            for i in range(len(stops) - 1):
                p0, c0 = stops[i]
                p1, c1 = stops[i + 1]
                if p0 <= t <= p1 or i == len(stops) - 2:
                    local = min(1.0, max(0.0, (t - p0) / (p1 - p0)))
                    px[x, y] = lerp(c0, c1, local)
                    break
    return small.resize(size, Image.Resampling.BICUBIC).convert("RGBA")


def draw_snowflake(draw, cx, cy, r, width, fill, levels=((0.60, 0.30, 46), (0.84, 0.16, 46))):
    """Copos de 6 brazos con ramificaciones y puntas redondeadas."""
    cap = width / 2

    def line(p1, p2):
        draw.line([p1, p2], fill=fill, width=max(1, int(round(width))))
        for p in (p1, p2):
            draw.ellipse([p[0] - cap, p[1] - cap, p[0] + cap, p[1] + cap], fill=fill)

    for k in range(6):
        theta = math.radians(k * 60)
        ux, uy = math.sin(theta), -math.cos(theta)
        line((cx, cy), (cx + ux * r, cy + uy * r))
        for t, bl, ang in levels:
            bx, by = cx + ux * r * t, cy + uy * r * t
            for sgn in (-1, 1):
                phi = theta + math.radians(ang) * sgn
                ex, ey = bx + math.sin(phi) * r * bl, by - math.cos(phi) * r * bl
                line((bx, by), (ex, ey))
    draw.ellipse([cx - cap, cy - cap, cx + cap, cy + cap], fill=fill)


def make_icon(size: int, rounded: bool = True) -> Image.Image:
    """Icono de la app: placa azul profunda con copo de hielo en degradado."""
    ss = 4
    s = size * ss
    bg = gradient((s, s), [(0.0, (16, 59, 102)), (0.52, (8, 32, 58)), (1.0, (4, 16, 30))])
    if rounded:
        mask = Image.new("L", (s, s), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.225), fill=255)
        bg.putalpha(mask)

    border = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    bd = ImageDraw.Draw(border)
    pad = s * 0.022
    bd.rounded_rectangle(
        [pad, pad, s - pad, s - pad],
        radius=int(s * 0.205 if rounded else s * 0.20),
        outline=(139, 233, 255, 72),
        width=max(2, int(s * 0.011)),
    )

    flake_mask = Image.new("L", (s, s), 0)
    draw_snowflake(
        ImageDraw.Draw(flake_mask),
        s / 2,
        s / 2,
        s * 0.30,
        s * 0.046,
        255,
        levels=((0.61, 0.30, 46),),
    )

    glow = flake_mask.filter(ImageFilter.GaussianBlur(s * 0.03))
    glow_layer = Image.new("RGBA", (s, s), (80, 200, 255, 0))
    glow_layer.putalpha(glow.point(lambda v: int(v * 0.6)))

    ice = gradient((s, s), [(0.0, (242, 253, 255)), (0.45, (139, 233, 255)), (1.0, (43, 159, 232))])
    ice.putalpha(flake_mask)

    out = bg
    out.alpha_composite(glow_layer)
    out.alpha_composite(border)
    out.alpha_composite(ice)
    return out.resize((size, size), Image.Resampling.LANCZOS)


def make_mark_tile(size: int) -> Image.Image:
    """Placa celeste con copo oscuro (marca para la imagen OG)."""
    ss = 4
    s = size * ss
    bg = gradient((s, s), [(0.0, (170, 240, 255)), (0.48, (56, 189, 248)), (1.0, (37, 99, 235))])
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.28), fill=255)
    bg.putalpha(mask)
    flake = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw_snowflake(ImageDraw.Draw(flake), s / 2, s / 2, s * 0.30, s * 0.062, (4, 24, 43, 255))
    bg.alpha_composite(flake)
    return bg.resize((size, size), Image.Resampling.LANCZOS)


def load_font(path: Path, size: int, weight: str | None = None) -> ImageFont.FreeTypeFont:
    f = ImageFont.truetype(str(path), size)
    if weight:
        try:
            f.set_variation_by_name(weight)
        except Exception:
            pass
    return f


def draw_gradient_text(base: Image.Image, xy, text, font, c1, c2, right_c2=None):
    mask = Image.new("L", base.size, 0)
    ImageDraw.Draw(mask).text(xy, text, font=font, fill=255, anchor="ls")
    bbox = mask.getbbox()
    if not bbox:
        return
    x0, y0, x1, y1 = bbox
    grad = Image.new("RGBA", base.size, (0, 0, 0, 0))
    gp = grad.load()
    end = right_c2 or c2
    for x in range(x0, x1):
        t = (x - x0) / max(1, x1 - x0 - 1)
        col = lerp(c1, end, t) + (255,)
        for y in range(y0, y1):
            gp[x, y] = col
    base.paste(grad, (0, 0), mask)


def make_og() -> Image.Image:
    W, H = 1200, 630
    base = gradient((W, H), [(0.0, (9, 32, 60)), (0.5, (5, 19, 37)), (1.0, (3, 9, 18))])

    # Resplandores
    for box, color, blur in [
        ([620, -360, 1560, 520], (37, 140, 230, 150), 140),
        ([-280, 240, 440, 840], (30, 64, 175, 95), 150),
        ([760, 380, 1240, 760], (14, 165, 233, 70), 120),
    ]:
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(layer).ellipse(box, fill=color)
        base.alpha_composite(layer.filter(ImageFilter.GaussianBlur(blur)))

    # Arte decorativo (copo gigante + anillo punteado + destellos) a 2x
    ss = 2
    art = Image.new("RGBA", (W * ss, H * ss), (0, 0, 0, 0))
    ad = ImageDraw.Draw(art)
    cx, cy, R = 1005 * ss, 318 * ss, 242 * ss
    ring_r = 294 * ss
    for i in range(54):
        a0 = i * (360 / 54)
        ad.arc([cx - ring_r, cy - ring_r, cx + ring_r, cy + ring_r], start=a0, end=a0 + 3.4, fill=(127, 227, 255, 95), width=round(2.4 * ss))
    draw_snowflake(ad, cx, cy, R, 15 * ss, (140, 230, 255, 66))

    def star(d, x, y, r, fill):
        pts = []
        for i in range(8):
            ang = math.radians(i * 45 - 90)
            rr = r if i % 2 == 0 else r * 0.2
            pts.append((x + math.cos(ang) * rr, y + math.sin(ang) * rr))
        d.polygon(pts, fill=fill)

    for sx, sy, sr, sa in [(735, 148, 20, 190), (1138, 486, 15, 160), (852, 520, 12, 130), (1092, 128, 13, 140), (770, 392, 9, 110), (986, 596, 10, 130)]:
        star(ad, sx * ss, sy * ss, sr * ss, (223, 250, 255, sa))
    base.alpha_composite(art.resize((W, H), Image.Resampling.LANCZOS))

    # Marca
    base.alpha_composite(make_mark_tile(62), (88, 70))
    d = ImageDraw.Draw(base)
    d.text((170, 101), "Fábrica de Hielos", font=load_font(SORA, 31, "SemiBold"), fill=(244, 251, 255, 255), anchor="lm")

    # Titular
    h_font = load_font(SORA, 72, "ExtraBold")
    d.text((86, 262), "Hielo puro,", font=h_font, fill=(244, 252, 255, 255), anchor="ls")
    draw_gradient_text(base, (86, 350), "directo de fábrica.", h_font, (226, 249, 255), (76, 199, 247))
    d = ImageDraw.Draw(base)

    # Formatos
    fmt_font = load_font(INTER, 24, "SemiBold")
    d.text((88, 428), "Hielo en cubos   ·   Escamas   ·   Frappé   ·   Barras", font=fmt_font, fill=(126, 205, 238, 255), anchor="ls")

    # Línea divisoria
    d.line([(88, 466), (600, 466)], fill=(148, 220, 255, 42), width=1)

    # Fila inferior: píldora "Muy pronto" + dominio
    pill_font = load_font(SORA, 23, "SemiBold")
    domain_font = load_font(INTER, 25, "Medium")
    pill_text = "Muy pronto"
    tw = d.textlength(pill_text, font=pill_font)
    px, py, ph = 88, 498, 56
    pw = 30 + 12 + 14 + tw + 30
    d.rounded_rectangle([px, py, px + pw, py + ph], radius=ph // 2, fill=(56, 189, 248, 34), outline=(127, 227, 255, 92), width=2)
    d.ellipse([px + 30 - 6, py + ph // 2 - 6, px + 30 + 6, py + ph // 2 + 6], fill=(125, 249, 228, 255))
    d.text((px + 30 + 12 + 14, py + ph // 2 + 1), pill_text, font=pill_font, fill=(214, 247, 255, 255), anchor="lm")
    d.text((px + pw + 24, py + ph // 2 + 1), "fabricadehielos.cl", font=domain_font, fill=(160, 214, 242, 255), anchor="lm")

    return base.convert("RGB")


def main() -> None:
    ASSETS.mkdir(parents=True, exist_ok=True)
    make_icon(180, rounded=False).save(ASSETS / "apple-touch-icon.png", optimize=True)
    make_icon(192).save(ASSETS / "icon-192.png", optimize=True)
    make_icon(512).save(ASSETS / "icon-512.png", optimize=True)
    make_icon(32).save(ASSETS / "favicon-32.png", optimize=True)

    og = make_og()
    og.save(ASSETS / "og-image.jpg", quality=90, optimize=True, progressive=True)
    og.save(ASSETS / "og-image.png", optimize=True)

    for name in ("apple-touch-icon.png", "icon-192.png", "icon-512.png", "favicon-32.png", "og-image.jpg"):
        p = ASSETS / name
        print(f"{name:24s} {p.stat().st_size / 1024:7.1f} KB")


if __name__ == "__main__":
    main()
