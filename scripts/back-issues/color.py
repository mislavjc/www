import math

def hex_to_oklch(h):
    h = h.lstrip('#')
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = lin(r), lin(g), lin(b)
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l, m, s = (x ** (1 / 3) for x in (l, m, s))
    L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s
    A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
    B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    return L, math.hypot(A, B), math.degrees(math.atan2(B, A)) % 360

def hue_bucket(p, c):
    L, C, H = hex_to_oklch(p)
    if C < 0.045:
        L2, C2, H2 = hex_to_oklch(c)
        if C2 >= 0.06:
            L, C, H = L2, C2, H2
    if L < 0.28:
        return 'black'
    if C < 0.045:
        return 'black' if L < 0.33 else 'neutral'
    if H >= 345 or H < 50:
        if L > 0.74 and H < 40 or H >= 345 and L > 0.66:
            return 'pink'
        if H >= 35 and L < 0.5 and C < 0.13:
            return 'brown'
        return 'red'
    if H < 78:
        return 'brown' if L < 0.6 and C < 0.14 else 'orange'
    if H < 118:
        return 'brown' if L < 0.55 else 'yellow'
    if H < 200:
        return 'green'
    if H < 290:
        return 'blue'
    return 'pink' if L > 0.72 else 'purple'
