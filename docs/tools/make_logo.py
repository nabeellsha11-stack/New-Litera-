#!/usr/bin/env python3
"""Draws the shapes of the NewLitera logo (the N made of twigs) and prints them as JSON.

Each twig is a FILLED shape, not a line: a centre line is swept with a width that changes along it (thick at the base, thin at the
tip), with knots where the wood swells and a little wobble, so the ends taper to a point like a real twig instead of stopping flat.
The output is pasted into frontend/src/components/Logo.tsx (TWIGS) and frontend/public/favicon.svg.
Run:  python3 docs/tools/make_logo.py            (prints JSON)       python3 docs/tools/make_logo.py --svg  (prints a test SVG)
The numbers (control points, widths) are the design: change them here, run again, look, and paste.
"""
import json, math, random, sys

rng = random.Random(7)  # fixed: the wobble is the same every time


def catmull(points, n):
    """Samples a smooth curve through the points (Catmull-Rom), n samples."""
    pts = [points[0]] + points + [points[-1]]
    out = []
    segs = len(points) - 1
    for i in range(n):
        t = i / (n - 1) * segs
        k = min(int(t), segs - 1)
        u = t - k
        p0, p1, p2, p3 = pts[k], pts[k + 1], pts[k + 2], pts[k + 3]
        out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u * u + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * u ** 3) for j in (0, 1)))
    return out


def bezier_path(pts, close_to=None):
    """A smooth path through the points: Catmull-Rom turned into cubic Beziers."""
    p = [pts[0]] + pts + [pts[-1]]
    d = f"M{pts[0][0]:.1f} {pts[0][1]:.1f}"
    for i in range(1, len(p) - 2):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f"C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.1f} {p2[1]:.1f}"
    return d


def twig(control, base, tip, knots=(), wobble=0.06, samples=22, bulge=0.9):
    """A tapering twig along a smooth centre line. base/tip: width at the two ends. knots: (position 0..1, swelling)."""
    c = catmull(control, samples)
    left, right = [], []
    for i, (x, y) in enumerate(c):
        u = i / (samples - 1)
        # width: a smooth taper from base to a point (the tip), plus swellings at the knots and a little wobble
        w = base + (tip - base) * (u ** 0.85)
        for pos, size in knots:
            w += size * math.exp(-(((u - pos) / 0.045) ** 2))
        w *= 1 + rng.uniform(-wobble, wobble)
        w = max(w, 0.18) if i < samples - 1 else 0.12
        a, b = c[max(i - 1, 0)], c[min(i + 1, samples - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        n = math.hypot(dx, dy) or 1
        nx, ny = -dy / n, dx / n
        left.append((x + nx * w / 2, y + ny * w / 2))
        right.append((x - nx * w / 2, y - ny * w / 2))
    outline = left + list(reversed(right))
    return bezier_path(outline) + "Z"


def shapes(simple=False):
    t = {}
    k = 1.45 if simple else 1.0  # the simple drawing is thicker
    # --- the three twigs of the N ---
    # left stem: from the foot (bottom) to the top; sways a little, swells at two knots, ends in a thin tip
    t["left"] = twig([(13.2, 66), (14.8, 52), (13.0, 34), (14.4, 20), (13.6, 8.5)], 4.8 * k, 0.4, knots=[(0.28, 0.9), (0.6, 0.7)])
    # diagonal: a heavier branch that leaves the top of the left stem and arrives at the foot of the right one
    t["diag"] = twig([(13.6, 11), (21.5, 25), (33.0, 43), (43.5, 56), (50.5, 63.5)], 3.2 * k, 5.6 * k, knots=[(0.55, 1.1)], wobble=0.05)
    # right stem: from the foot up to a thin tip
    t["right"] = twig([(50.4, 64.5), (51.8, 48), (48.6, 31), (50.4, 18), (49.6, 7.5)], 5.2 * k, 0.4, knots=[(0.33, 0.8), (0.66, 0.6)])
    if simple:
        return t
    # --- the small things a real twig has ---
    # roots at the feet: thin, tapering, spreading
    t["rootL1"] = twig([(13.4, 65), (10.5, 67.5), (6.5, 67.4)], 2.3, 0.2, samples=10)
    t["rootL2"] = twig([(14.4, 65.5), (17.6, 68.2), (20.5, 68.6)], 1.8, 0.2, samples=10)
    t["rootR1"] = twig([(50.6, 63.5), (54, 66), (58.5, 65.4)], 2.4, 0.2, samples=10)
    t["rootR2"] = twig([(49.6, 64), (47, 67.2), (44, 68)], 1.8, 0.2, samples=10)
    # shoots (side twigs), some with a fork
    t["shoot1"] = twig([(14.2, 38), (10.8, 36.5), (7.8, 33.2), (6.0, 29.4)], 1.9, 0.25, samples=10)
    t["shoot2"] = twig([(50.0, 45), (53.8, 44.2), (56.8, 41.6), (58.4, 38)], 1.9, 0.25, samples=10)
    t["shoot3"] = twig([(31.5, 40.5), (33.6, 45.5), (32.6, 50.2), (29.8, 53.4)], 1.7, 0.25, samples=10)
    t["shoot4"] = twig([(14.6, 22.5), (17.6, 21.2), (19.8, 18.8), (20.8, 15.8)], 1.5, 0.2, samples=9)
    t["shoot5"] = twig([(49.6, 32.5), (46.4, 32), (44.2, 30), (43.2, 27)], 1.5, 0.2, samples=9)
    # forks at the two tips
    t["tipL"] = twig([(13.7, 12), (11.6, 8.6), (9.6, 6.6)], 1.4, 0.15, samples=8)
    t["tipR"] = twig([(49.8, 11.5), (52, 8.4), (54.6, 7)], 1.4, 0.15, samples=8)
    return t


if __name__ == "__main__":
    full, simple = shapes(False), shapes(True)
    if "--svg" in sys.argv:
        paths = "".join(f'<path d="{d}"/>' for d in full.values())
        print(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -8 76 82" fill="currentColor">{paths}</svg>')
    else:
        print(json.dumps({"full": full, "simple": simple}, indent=1))
