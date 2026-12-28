#!/usr/bin/env python3
"""Construit le site vitrine (dossier `site/`) dans `site-dist/`.

Copie les fichiers du site, écrit la page « Nouveautés » à partir de l'historique
de l'application (`frontend/src/modules/whatsNew/releases.ts`), la page 404 et le
plan du site pour les moteurs de recherche. Bibliothèque standard seulement :
c'est la commande de construction du Worker Cloudflare (voir wrangler.jsonc).

    python3 scripts/site/build.py [dossier de sortie]
"""

from __future__ import annotations

import html
import re
import shutil
import sys
from dataclasses import dataclass
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "site"
RELEASES = ROOT / "frontend" / "src" / "modules" / "whatsNew" / "releases.ts"
SITE_URL = "https://decouvrir-opencoach.homecronos.ovh"

MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
)

_STRING = r"'((?:[^'\\]|\\.)*)'"
_ENTRY = re.compile(
    r"version:\s*" + _STRING + r",\s*date:\s*" + _STRING + r",\s*title:\s*" + _STRING
    + r",\s*items:\s*\[(.*?)\]",
    re.S,
)


@dataclass(frozen=True)
class Release:
    version: str
    day: date
    title: str
    items: tuple[str, ...]


def _unquote(text: str) -> str:
    return re.sub(r"\\(.)", r"\1", text)


def read_releases(source: str) -> list[Release]:
    """Lit les versions de `releases.ts`, dans l'ordre du fichier (la plus récente d'abord)."""
    releases = []
    for version, day, title, items in _ENTRY.findall(source):
        releases.append(Release(
            version=_unquote(version),
            day=date.fromisoformat(_unquote(day)),
            title=_unquote(title),
            items=tuple(_unquote(item) for item in re.findall(_STRING, items)),
        ))
    return releases


def readable_day(day: date) -> str:
    return f"{day.day} {MONTHS[day.month - 1]} {day.year}"


def _part(page: str, name: str) -> str:
    match = re.search(rf"<!--{name}-START-->(.*?)<!--{name}-END-->", page, re.S)
    if not match:
        raise SystemExit(f"Repère {name} introuvable dans site/index.html")
    return match.group(1).strip()


def _page(index: str, *, title: str, description: str, path: str, body: str, robots: str = "") -> str:
    meta_robots = f'\n<meta name="robots" content="{robots}">' if robots else ""
    return f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(description)}">
<link rel="canonical" href="{SITE_URL}{path}">{meta_robots}
<meta name="theme-color" content="#f6f5f1">
<link rel="icon" href="/assets/img/logo.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="OpenCoach">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(description)}">
<meta property="og:image" content="{SITE_URL}/assets/img/og.png">
</head>
<body>
<a class="skip" href="#contenu">Aller au contenu</a>
{_part(index, "HEADER")}
<main id="contenu" class="wrap">
{body}
</main>
{_part(index, "FOOTER")}
</body>
</html>
"""


def news_page(index: str, releases: list[Release]) -> str:
    blocks = []
    for release in releases:
        items = "\n".join(f"<li>{html.escape(item)}</li>" for item in release.items)
        blocks.append(
            f'<article class="release">\n<h2>{html.escape(release.title)}</h2>\n'
            f'<p class="meta">Version {html.escape(release.version)} · '
            f'<time datetime="{release.day.isoformat()}">{readable_day(release.day)}</time></p>\n'
            f"<ul>\n{items}\n</ul>\n</article>"
        )
    body = (
        '<div class="news">\n<p class="kicker">Nouveautés</p>\n<h1>Ce qui a changé dans OpenCoach</h1>\n'
        '<p class="lead" style="margin-top: 18px">OpenCoach évolue presque chaque jour. Voici les dernières '
        'nouveautés, telles que les athlètes les découvrent dans l’application.</p>\n'
        + "\n".join(blocks)
        + '\n<p style="margin-top: 32px">L’historique complet est sur '
        '<a href="https://github.com/marmoul70/OpenCoach">GitHub</a>.</p>\n</div>'
    )
    return _page(
        index,
        title="Nouveautés — OpenCoach",
        description="Les dernières nouveautés d’OpenCoach, le coach de course à pied et de trail gratuit et open source.",
        path="/nouveautes/",
        body=body,
    )


def not_found_page(index: str) -> str:
    body = (
        '<div class="news">\n<h1>Cette page n’existe pas.</h1>\n'
        '<p class="lead" style="margin-top: 18px">Le lien est peut-être ancien. '
        '<a href="/">Retourne à l’accueil</a> pour découvrir OpenCoach.</p>\n</div>'
    )
    return _page(index, title="Page introuvable — OpenCoach", description="Cette page n’existe pas.",
                 path="/404", body=body, robots="noindex")


def sitemap(pages: list[tuple[str, date]]) -> str:
    urls = "\n".join(
        f"  <url><loc>{SITE_URL}{path}</loc><lastmod>{day.isoformat()}</lastmod></url>" for path, day in pages
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{urls}\n</urlset>\n"
    )


def build(output: Path) -> None:
    if output.exists():
        shutil.rmtree(output)
    shutil.copytree(SOURCE, output)
    index = (SOURCE / "index.html").read_text(encoding="utf-8")
    releases = read_releases(RELEASES.read_text(encoding="utf-8"))
    if not releases:
        raise SystemExit("Aucune version lue dans releases.ts")
    latest = releases[0].day
    (output / "nouveautes").mkdir()
    (output / "nouveautes" / "index.html").write_text(news_page(index, releases[:30]), encoding="utf-8")
    (output / "404.html").write_text(not_found_page(index), encoding="utf-8")
    (output / "sitemap.xml").write_text(sitemap([("/", latest), ("/nouveautes/", latest)]), encoding="utf-8")
    print(f"Site construit dans {output} ({len(releases[:30])} nouveautés, dernière : {releases[0].version})")


if __name__ == "__main__":
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "site-dist")
