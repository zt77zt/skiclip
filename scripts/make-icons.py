"""Erzeugt die Icons der PWA (einmalig, Ergebnis liegt in public/icons).

Aufruf: python3 scripts/make-icons.py public/icons
Motiv: verschneiter Berg vor Winterhimmel, orange Carving-Spur vom Gipfel ins Tal.
SVG und PNGs entstehen aus denselben Formen (Raster 512 × 512).
"""
from PIL import Image, ImageDraw
import sys

SKY_TOP = (38, 104, 160)     # #2668a0
SKY_BOTTOM = (13, 43, 71)    # #0d2b47 = theme_color
SNOW = (242, 246, 250)       # #f2f6fa
SHADE = (184, 210, 232)      # #b8d2e8 Schattenseite
ACCENT = (255, 181, 71)      # #ffb547 wie --accent

# Bergkette: Umriss (hell) und Schattenflächen (rechts der Grate)
RIDGE = [(-8, 300), (92, 214), (148, 252), (296, 112), (382, 196), (430, 168), (520, 250), (520, 520), (-8, 520)]
SHADOWS = [
    [(92, 214), (148, 252), (124, 262), (110, 236)],
    [(296, 112), (382, 196), (352, 212), (326, 168), (314, 206), (302, 150)],
    [(430, 168), (520, 250), (520, 268), (462, 214)],
]
# Carving-Spur: kubische Bézierkurven vom Gipfel nach unten
TRACK = [
    ((300, 132), (250, 190), (360, 230), (300, 290)),
    ((300, 290), (240, 350), (170, 340), (190, 410)),
    ((190, 410), (205, 460), (300, 470), (330, 540)),
]
TRACK_W = 20


def bezier(p0, p1, p2, p3, n=40):
    pts = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        pts.append((
            u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
            u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1],
        ))
    return pts


def track_points():
    pts = []
    for seg in TRACK:
        pts += bezier(*seg)[1 if pts else 0:]
    return pts


def draw(size, maskable):
    ss = 4  # Supersampling für glatte Kanten
    S = size * ss
    s = S / 512
    k = 0.8 if maskable else 1.0  # maskable: Motiv in die sichere Zone schrumpfen
    off = S * (1 - k) / 2

    bg = Image.new("RGBA", (S, S))
    gd = ImageDraw.Draw(bg)
    for y in range(S):
        t = y / (S - 1)
        gd.line([(0, y), (S, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(SKY_TOP, SKY_BOTTOM)) + (255,))

    d = ImageDraw.Draw(bg)
    P = lambda x, y: (off + x * s * k, off + y * s * k)
    ridge = [P(x, y) for x, y in RIDGE]
    if maskable:
        # Grat bis an den Rand verlängern, Schnee bis unten, damit die Maske nirgends abgeschnitten wirkt
        (xa, ya), (xb, yb) = ridge[0], ridge[1]
        ridge[0] = (0, ya - (yb - ya) / (xb - xa) * xa)
        (xa, ya), (xb, yb) = ridge[5], ridge[6]
        ridge[6] = (S, yb + (yb - ya) / (xb - xa) * (S - xb))
        ridge[7:] = [(S, S), (0, S)]
    d.polygon(ridge, fill=SNOW)
    for sh in SHADOWS[:2] if maskable else SHADOWS:  # die rechte Schattenfläche endet am Rand
        d.polygon([P(x, y) for x, y in sh], fill=SHADE)
    tp = [P(x, y) for x, y in track_points()]
    if maskable:  # Spur bis an den unteren Rand
        (xa, ya), (xb, yb) = tp[-2], tp[-1]
        tp.append((xb + (xb - xa) / (yb - ya) * (S - yb), S))
    w = round(TRACK_W * s * k)
    d.line(tp, fill=ACCENT, width=w, joint="curve")
    r = w / 2
    x0, y0 = tp[0]
    d.ellipse([x0 - r, y0 - r, x0 + r, y0 + r], fill=ACCENT)

    if not maskable:
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=96 * s, fill=255)
        bg.putalpha(mask)
    return bg.resize((size, size), Image.LANCZOS)


def hexc(c):
    return "#%02x%02x%02x" % c


def svg():
    pts = lambda ps: " ".join(f"{x},{y}" for x, y in ps)
    path = f"M{TRACK[0][0][0]},{TRACK[0][0][1]}" + "".join(
        f" C{a[0]},{a[1]} {b[0]},{b[1]} {c[0]},{c[1]}" for _, a, b, c in TRACK)
    shadows = "\n".join(f'<polygon points="{pts(sh)}" fill="{hexc(SHADE)}"/>' for sh in SHADOWS)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{hexc(SKY_TOP)}"/><stop offset="1" stop-color="{hexc(SKY_BOTTOM)}"/></linearGradient>
<clipPath id="r"><rect width="512" height="512" rx="96"/></clipPath>
</defs>
<g clip-path="url(#r)">
<rect width="512" height="512" fill="url(#sky)"/>
<polygon points="{pts(RIDGE)}" fill="{hexc(SNOW)}"/>
{shadows}
<path d="{path}" fill="none" stroke="{hexc(ACCENT)}" stroke-width="{TRACK_W}" stroke-linecap="round" stroke-linejoin="round"/>
</g>
</svg>
"""


out = sys.argv[1]
draw(192, False).save(f"{out}/icon-192.png")
draw(512, False).save(f"{out}/icon-512.png")
draw(512, True).save(f"{out}/icon-512-maskable.png")
with open(f"{out}/icon.svg", "w") as f:
    f.write(svg())
