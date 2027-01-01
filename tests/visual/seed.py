"""Remplit un serveur OpenCoach vide avec un athlète fictif, pour le contrôle visuel des pages.

Données inventées seulement (dépôt public) : Camille Martin, « Trail des Crêtes », sorties du faux
Intervals.icu (``scripts/dev/fake_intervals.py``). Aucun service extérieur : parcours et tracé GPX
sont calculés ici. Écrit ``ids.json`` (course, parcours, séances…) pour ``pages.mjs``.

    python tests/visual/seed.py http://127.0.0.1:8011 <dossier de sortie>
"""

from __future__ import annotations

import json
import math
import sys
from datetime import date, timedelta
from pathlib import Path

import httpx

BASE, OUT = sys.argv[1], Path(sys.argv[2])
PIN = "246810"


def check(label: str, response: httpx.Response) -> httpx.Response:
    if response.status_code >= 400:
        raise SystemExit(f"{label} : {response.status_code} {response.text[:300]}")
    return response


def loop(center: tuple[float, float], radius_km: float, points: int = 160) -> list[list[float]]:
    """Boucle lisse autour d'un point, avec du relief (latitude, longitude, altitude)."""

    lat0, lon0 = center
    result = []
    for index in range(points + 1):
        angle = 2 * math.pi * index / points
        wobble = 1 + 0.18 * math.sin(3 * angle)
        lat = lat0 + radius_km * wobble * math.cos(angle) / 111.0
        lon = lon0 + radius_km * wobble * math.sin(angle) / (111.0 * math.cos(math.radians(lat0)))
        elevation = 400 + 380 * math.sin(angle * 2) ** 2 + 60 * math.sin(angle * 7)
        result.append([round(lat, 6), round(lon, 6), round(elevation, 1)])
    return result


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    client = httpx.Client(base_url=BASE, timeout=300)
    account = check("compte", client.post("/api/auth/register", json={
        "first_name": "Camille", "last_name": "Martin", "email": "camille@example.test",
        "pin": PIN, "accept_terms": True,
    })).json()
    if not client.cookies.get("opencoach_session"):
        check("connexion", client.post("/api/auth/login", json={"username": account["username"], "pin": PIN}))

    profile = check("profil", client.get("/api/profile")).json()
    profile["identity"].update(birth_date="1990-04-12", gender="female")
    profile["body"].update(height_cm=168, weight_kg=58)
    profile["physiology"].update(
        max_heart_rate=188, resting_heart_rate=50, vma=15.0,
        threshold_heart_rate_1=152, threshold_heart_rate_2=171,
        heart_rate_zones={"z1": {"max_bpm": 141}, "z2": {"max_bpm": 152}, "z3": {"max_bpm": 162},
                          "z4": {"max_bpm": 171}, "z5": {"max_bpm": 188}},
    )
    profile["training"].update(
        weekly_sessions=5, weekly_duration_minutes=330, available_days=[1, 2, 3, 5, 6],
        experience="intermediate", sport_disciplines=["trail_running", "road_running"],
    )
    profile["location"].update(name="Valence", latitude=45.0, longitude=5.0)
    check("profil", client.put("/api/profile", json=profile))

    # Sorties, nuits et calendrier du faux Intervals.icu (identifiant fictif i000000).
    check("intervals", client.put("/api/integrations/intervals/connection",
                                  json={"athlete_id": "i000000", "api_key": "cle-factice"}))
    check("synchro", client.post("/api/integrations/intervals/sync?days=60"))

    today = date.today()
    track = loop((45.02, 5.08), 3.2)
    gpx = (
        '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="OpenCoach"><trk>'
        "<name>Trail des Crêtes</name><trkseg>"
        + "".join(f'<trkpt lat="{lat}" lon="{lon}"><ele>{ele}</ele></trkpt>' for lat, lon, ele in track)
        + "</trkseg></trk></gpx>"
    )
    race = check("course", client.post("/api/races", json={
        "date": (today + timedelta(days=74)).isoformat(), "name": "Trail des Crêtes", "location": "Valence",
        "race_type": "trail", "priority": "primary", "distance_km": 32, "elevation_gain_m": 1450,
        "start_time": "08:30", "target_time_minutes": 270,
    })).json()
    check("tracé", client.put(f"/api/races/{race['id']}/course", params={"file_name": "trail.gpx"},
                              content=gpx.encode(), headers={"Content-Type": "application/gpx+xml"}))
    check("course passée", client.post("/api/races", json={
        "date": (today - timedelta(days=40)).isoformat(), "name": "10 km de la Plaine", "location": "Valence",
        "race_type": "road", "priority": "training", "distance_km": 10, "elevation_gain_m": 40,
    }))

    anchors = [[lat, lon] for lat, lon, _ in track[::40]]
    legs = [
        {"mode": "straight", "points": track[index * 40:(index + 1) * 40 + 1]}
        for index in range(len(anchors) - 1)
    ]
    route = check("parcours", client.post("/api/routes", json={
        "name": "Boucle des coteaux", "anchors": anchors, "legs": legs,
    })).json()

    check("programme", client.post("/api/coach/programme"))
    band = check("élastique", client.post("/api/equipment/gear", json={
        "category": "strength_band", "name": "Élastique de renfo", "band_level": "medium",
    })).json()
    check("facture", client.post(
        "/api/equipment/proofs",
        params={"kind": "gear", "ref_id": band["id"], "purchased_on": today.isoformat(), "file_name": "facture.pdf"},
        content=b"%PDF-1.4 facture fictive",
    ))
    check("ressenti", client.post("/api/coach/check-in", json={"energy_rating": 4, "pain_wellness_rating": 4}))
    check("rappel", client.post("/api/reminders", json={
        "title": "Inscriptions du Trail des Crêtes",
        "remind_on": (today + timedelta(days=3)).isoformat(), "remind_at": "09:00",
    }))

    sessions = check("séances", client.get("/api/training-sessions", params={
        "start": (today - timedelta(days=7)).isoformat(), "end": (today + timedelta(days=14)).isoformat(),
    })).json()
    activities = check("sorties", client.get("/api/activities", params={"since": (today - timedelta(days=30)).isoformat()})).json()
    items = activities if isinstance(activities, list) else activities.get("items", [])
    with_track = next((item for item in items if "trail" in (item.get("sport_type") or "").lower()), items[0] if items else None)

    ids = {
        "race": race["id"],
        "route": route["id"],
        "session": sessions[0]["id"] if sessions else None,
        "activity": f"/activities/{with_track['provider']}/{with_track['provider_activity_id']}" if with_track else None,
        "cookie": client.cookies.get("opencoach_session"),
    }
    (OUT / "ids.json").write_text(json.dumps(ids, indent=1), encoding="utf-8")
    print("Athlète fictif prêt :", {key: value for key, value in ids.items() if key != "cookie"})


if __name__ == "__main__":
    main()
