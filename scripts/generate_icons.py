#!/usr/bin/env python3
"""Generate Onde browser icon assets (ICO, PNGs, Inno Setup BMPs)."""

import math
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
BRANDING = ROOT / "branding"
BRANDING.mkdir(parents=True, exist_ok=True)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def lerp_color(c1, c2, t: float):
    return tuple(int(round(lerp(a, b, t))) for a, b in zip(c1, c2))


def sample_cubic(p0, p1, p2, p3, steps=200):
    pts = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = (
            mt**3 * p0[0]
            + 3 * mt**2 * t * p1[0]
            + 3 * mt * t**2 * p2[0]
            + t**3 * p3[0]
        )
        y = (
            mt**3 * p0[1]
            + 3 * mt**2 * t * p1[1]
            + 3 * mt * t**2 * p2[1]
            + t**3 * p3[1]
        )
        pts.append((x, y))
    return pts


def draw_gradient_stroke(img: Image.Image, points, width: float, c_start, c_end, alpha=255):
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    r = width / 2.0
    n = len(points)
    for i, (x, y) in enumerate(points):
        t = i / max(1, n - 1)
        col = lerp_color(c_start, c_end, t) + (alpha,)
        draw.ellipse((x - r, y - r, x + r, y + r), fill=col)
    return Image.alpha_composite(img, overlay)


def render_icon(size: int = 1024) -> Image.Image:
    s = size / 256.0
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))

    # Diagonal gradient background
    grad = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = grad.load()
    c0 = (15, 23, 42)     # #0F172A
    c1 = (21, 62, 99)     # #153E63
    c2 = (14, 165, 233)   # #0EA5E9
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2.0 * (size - 1))
            if t < 0.55:
                col = lerp_color(c0, c1, t / 0.55)
            else:
                col = lerp_color(c1, c2, (t - 0.55) / 0.45)
            px[x, y] = col + (255,)

    # Squircle / rounded rect mask
    mask = Image.new("L", (size, size), 0)
    mdraw = ImageDraw.Draw(mask)
    pad = int(round(16 * s))
    radius = int(round(56 * s))
    mdraw.rounded_rectangle((pad, pad, size - pad, size - pad), radius=radius, fill=255)
    img.paste(grad, (0, 0), mask)

    # Wave 1 (upper, bright white/ice)
    w1_left = sample_cubic((52 * s, 114 * s), (76 * s, 76 * s), (108 * s, 76 * s), (128 * s, 106 * s), 160)
    w1_right = sample_cubic((128 * s, 106 * s), (148 * s, 136 * s), (180 * s, 136 * s), (204 * s, 98 * s), 160)
    img = draw_gradient_stroke(img, w1_left + w1_right[1:], 20 * s, (224, 242, 254), (255, 255, 255), 255)

    # Wave 2 (lower, cyan-sky)
    w2_left = sample_cubic((52 * s, 154 * s), (76 * s, 116 * s), (108 * s, 116 * s), (128 * s, 146 * s), 160)
    w2_right = sample_cubic((128 * s, 146 * s), (148 * s, 176 * s), (180 * s, 176 * s), (204 * s, 138 * s), 160)
    img = draw_gradient_stroke(img, w2_left + w2_right[1:], 18 * s, (56, 189, 248), (186, 230, 253), 235)

    return img


def render_wizard_large(icon_hi: Image.Image) -> Image.Image:
    w, h = 164, 314
    bg = Image.new("RGB", (w, h), (15, 23, 42))
    px = bg.load()
    c0 = (15, 23, 42)
    c1 = (21, 62, 99)
    c2 = (14, 165, 233)
    for y in range(h):
        t = y / (h - 1)
        col = lerp_color(c0, c1, t / 0.6) if t < 0.6 else lerp_color(c1, c2, (t - 0.6) / 0.4)
        for x in range(w):
            px[x, y] = col
    logo = icon_hi.resize((96, 96), Image.Resampling.LANCZOS)
    bg.paste(logo, ((w - 96) // 2, 72), logo)
    return bg


def render_wizard_small(icon_hi: Image.Image) -> Image.Image:
    w, h = 55, 58
    bg = Image.new("RGB", (w, h), (255, 255, 255))
    logo = icon_hi.resize((48, 48), Image.Resampling.LANCZOS)
    bg.paste(logo, ((w - 48) // 2, (h - 48) // 2), logo)
    return bg


def main():
    hi = render_icon(1024)

    # Standard PNG sizes for Firefox chrome branding
    for sz in (16, 32, 48, 64, 128, 256):
        out = hi.resize((sz, sz), Image.Resampling.LANCZOS)
        out.save(BRANDING / f"default{sz}.png")

    # About dialog logos
    hi.resize((192, 192), Image.Resampling.LANCZOS).save(BRANDING / "about-logo.png")
    hi.resize((384, 384), Image.Resampling.LANCZOS).save(BRANDING / "about-logo@2x.png")

    # Multi-size Windows ICO
    ico_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    hi.save(BRANDING / "onde.ico", format="ICO", sizes=ico_sizes)

    # Inno Setup wizard bitmaps
    render_wizard_large(hi).save(BRANDING / "wizard-large.bmp", format="BMP")
    render_wizard_small(hi).save(BRANDING / "wizard-small.bmp", format="BMP")

    print("Generated all Onde branding assets in", BRANDING)


if __name__ == "__main__":
    main()
