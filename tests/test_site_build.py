"""Site vitrine : construction de `site-dist/` (scripts/site/build.py)."""

import importlib.util
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_SPEC = importlib.util.spec_from_file_location("site_build", ROOT / "scripts" / "site" / "build.py")
site_build = importlib.util.module_from_spec(_SPEC)
sys.modules["site_build"] = site_build
_SPEC.loader.exec_module(site_build)


def test_lit_les_versions_de_quoi_de_neuf():
    source = """
  {
    version: '2.1.0',
    date: '2030-03-04',
    title: 'Une nouveauté',
    items: [
      'Première ligne avec « guillemets » et l’apostrophe.',
      'Deuxième ligne avec un \\'échappement\\'.',
    ],
  },
"""
    (release,) = site_build.read_releases(source)
    assert release.version == "2.1.0"
    assert release.day == date(2030, 3, 4)
    assert release.items[1] == "Deuxième ligne avec un 'échappement'."
    assert site_build.readable_day(release.day) == "4 mars 2030"


def test_toutes_les_versions_de_l_application_sont_lues():
    source = site_build.RELEASES.read_text(encoding="utf-8")
    assert len(site_build.read_releases(source)) == source.count("    version: '")


def test_construit_le_site(tmp_path):
    output = tmp_path / "dist"
    site_build.build(output)
    news = (output / "nouveautes" / "index.html").read_text(encoding="utf-8")
    assert news.count('<article class="release">') >= 1
    assert "<header" in news and "<footer" in news
    assert "noindex" in (output / "404.html").read_text(encoding="utf-8")
    sitemap = (output / "sitemap.xml").read_text(encoding="utf-8")
    assert f"<loc>{site_build.SITE_URL}/nouveautes/</loc>" in sitemap
    for name in ("index.html", "robots.txt", "_headers", "assets/site.css", "assets/img/og.png"):
        assert (output / name).exists(), name


def test_le_site_ne_charge_rien_de_l_exterieur():
    page = (ROOT / "site" / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "site" / "assets" / "site.css").read_text(encoding="utf-8")
    assert "fonts.googleapis" not in page + css
    assert "<script src" not in page
