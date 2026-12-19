"""Page publique d'un parcours partagé : la carte, les chiffres, le GPX.

Règles pures : une page HTML autonome (aucun script, aucun fichier
extérieur), lisible sur téléphone, avec un aperçu (Open Graph) pour les
messageries qui affichent les liens.
"""

from __future__ import annotations

from html import escape


def _number(value: float, digits: int = 1) -> str:
    return f"{value:.{digits}f}".replace(".", ",")


def route_summary(distance_km: float, gain_m: float | None) -> str:
    """« 12,4 km · 320 m D+ » ; le dénivelé seulement s'il y en a."""

    parts = [f"{_number(distance_km)} km"]
    if gain_m is not None and round(gain_m) > 0:
        parts.append(f"{round(gain_m)} m D+")
    return " · ".join(parts)


def build_share_page(
    *,
    name: str,
    distance_km: float,
    gain_m: float | None,
    page_url: str,
    image_url: str,
    gpx_url: str,
) -> str:
    title = escape(name or "Parcours")
    summary = escape(route_summary(distance_km, gain_m))
    return f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>{title} · OpenCoach</title>
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{summary} · GPX à télécharger">
<meta property="og:image" content="{escape(image_url)}">
<meta property="og:url" content="{escape(page_url)}">
<meta name="twitter:card" content="summary_large_image">
<style>
*{{box-sizing:border-box}}
body{{margin:0;background:#eef1f5;color:#0e1113;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}}
main{{max-width:560px;margin:0 auto;padding:16px 14px 40px}}
.brand{{font-size:14px;font-weight:700;color:#2e5bff;margin:4px 2px 12px}}
img{{display:block;width:100%;height:auto;border-radius:20px;background:#141a2b}}
h1{{font-size:26px;letter-spacing:-.03em;margin:16px 2px 4px}}
.sum{{font-size:16px;font-weight:600;color:#3a4148;margin:0 2px 18px}}
a.gpx{{display:flex;align-items:center;justify-content:center;gap:8px;height:52px;border-radius:999px;background:#2e5bff;color:#fff;font-size:16px;font-weight:700;text-decoration:none}}
p{{font-size:14px;color:#5b646c;line-height:1.5;margin:14px 2px 0}}
</style>
</head>
<body>
<main>
<div class="brand">OpenCoach</div>
<a href="{escape(image_url)}"><img src="{escape(image_url)}" alt="Carte du parcours {title}" width="1080" height="1350"></a>
<h1>{title}</h1>
<div class="sum">{summary}</div>
<a class="gpx" href="{escape(gpx_url)}" download>Télécharger le GPX</a>
<p>Le fichier GPX s’ouvre dans ta montre, ton application de course ou de randonnée.</p>
</main>
</body>
</html>
"""
