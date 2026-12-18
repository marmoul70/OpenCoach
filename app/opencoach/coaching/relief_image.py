"""Images PNG de l'e-mail de fin d'année, dessinées sans dépendance.

Les messageries retirent le SVG : le relief est rendu en PNG, colonne par
colonne, avec les bords adoucis.
"""

from __future__ import annotations

import struct
import zlib

NIGHT = (20, 26, 43)
BLUE = (91, 131, 255)
WHITE = (255, 255, 255)
FLAG = (169, 188, 255)


def encode_png(width: int, height: int, pixels: bytes | bytearray) -> bytes:
    """PNG RVB 8 bits à partir des octets de l'image, ligne par ligne."""

    def chunk(name: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))

    stride = width * 3
    raw = b"".join(b"\x00" + bytes(pixels[row * stride:(row + 1) * stride]) for row in range(height))
    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def _curve(values: list[float], position: float) -> float:
    """Valeur lissée entre deux points, sans jamais les dépasser."""

    index = min(int(position), len(values) - 2)
    share = position - index
    share = share * share * (3 - 2 * share)
    return values[index] + (values[index + 1] - values[index]) * share


def _mix(below: tuple, above: tuple, alpha: float) -> tuple[int, int, int]:
    return tuple(round(b + (a - b) * alpha) for b, a in zip(below, above))


def relief_png(
    values: list[float],
    *,
    width: int = 960,
    height: int = 300,
    until: float = 1.0,
    flags: tuple[float, ...] = (),
    minimum_span: float | None = None,
) -> bytes:
    """Relief plein, trait blanc, drapeaux aux endroits donnés (0 à 1).

    ``until`` : part de la largeur occupée (année en cours). Avec
    ``minimum_span``, le bas de l'image est la plus petite valeur et un relief
    plus faible que cet écart reste bas (profil d'altitude) ; sinon le bas est 0.
    """

    if len(values) < 2:
        values = [0.0, *values, 0.0]
    low = min(values) if minimum_span is not None else 0.0
    span = max(max(values) - low, minimum_span or 0.0) or 1.0
    top, base = 64, height - 14
    end = max(2, round(width * until))

    lines = [base - (_curve(values, x / (end - 1) * (len(values) - 1)) - low) / span * (base - top) for x in range(end)]
    # Couleur du remplissage : plus pâle vers le bas.
    fills = [_mix(NIGHT, BLUE, 0.78 * (1 - row / height) + 0.04) for row in range(height)]
    pixels = bytearray(bytes(NIGHT) * (width * height))

    def put(x: int, y: int, color: tuple, alpha: float) -> None:
        if 0 <= x < width and 0 <= y < height and alpha > 0:
            at = (y * width + x) * 3
            pixels[at:at + 3] = bytes(_mix(tuple(pixels[at:at + 3]), color, min(1.0, alpha)))

    for x, line in enumerate(lines):
        for y in range(max(0, int(line)), height):
            at = (y * width + x) * 3
            pixels[at:at + 3] = bytes(fills[y])
        slope = abs(lines[min(x + 1, end - 1)] - lines[max(x - 1, 0)]) / 2
        # Trait de 4 px d'épaisseur, mesurée perpendiculairement à la pente.
        half = 2 * (1 + slope * slope) ** 0.5
        for y in range(int(line - half) - 1, int(line + half) + 2):
            put(x, y, WHITE, half + 0.5 - abs(y + 0.5 - line))

    for share in flags:
        x = min(max(round(share * width), 1), width - 30)
        foot = lines[min(x, end - 1)]
        head = foot - 44
        for y in range(int(head), int(foot)):
            put(x, y, WHITE, 1)
            put(x + 1, y, WHITE, 1)
        for row in range(20):
            length = 26 * (1 - abs(row - 9.5) / 10)
            for step in range(int(length) + 1):
                put(x + 2 + step, int(head) + row, FLAG, length - step)
    return encode_png(width, height, pixels)
