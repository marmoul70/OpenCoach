#!/usr/bin/env python3
"""Faux Intervals.icu pour essayer OpenCoach sans montre ni compte.

Données entièrement inventées (athlète fictif, boucles tracées autour d'un point
arbitraire), recalculées à chaque démarrage : six semaines de sorties à pied et à
vélo avec trace GPS, altitude, FC, allure et cadence ; un relevé par nuit (sommeil,
FC de repos, VFC, récupération, VO2max, forme) ; un calendrier en mémoire qui reçoit
les séances envoyées par OpenCoach.

Usage :
    python3 scripts/dev/fake_intervals.py --port 18555
    OPENCOACH_FAKE_INTERVALS_URL=http://127.0.0.1:18555/api/v1   (dans le .env)
puis, sur un compte d'essai, Réglages → Intervals.icu : identifiant ``i000000``,
n'importe quelle clé. Seul cet identifiant fictif est redirigé : les vrais comptes
Intervals.icu continuent de parler à intervals.icu.

Le calendrier reçu se lit sur http://127.0.0.1:18555/_fake/events.
Bibliothèque standard seulement.
"""

from __future__ import annotations

import argparse
import json
import math
import random
from datetime import date, datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ATHLETE_ID = "i000000"
# Point arbitraire, sans lien avec personne.
CENTER = (45.0, 5.0)
WEEKS = 6

# (jour de la semaine, nom anglais comme une montre, type Intervals, minutes, km/h, D+ par km)
WEEK_TEMPLATE = [
    (1, "Morning Run", "Run", 45, 10.5, 8),
    (3, "Lunch Run", "Run", 55, 12.0, 6),
    (4, "Evening Ride", "Ride", 75, 26.0, 9),
    (5, "Afternoon Run", "Run", 40, 10.0, 5),
    (6, "Morning Trail", "TrailRun", 110, 8.5, 45),
]


def _loop(seconds: int, speed_kmh: float, climb_per_km: float, seed: int) -> dict[str, list]:
    """Une boucle fermée, un point par seconde."""
    rnd = random.Random(seed)
    distance_m = seconds * speed_kmh / 3.6
    radius_m = distance_m / (2 * math.pi)
    lat0, lng0 = CENTER[0] + rnd.uniform(-0.03, 0.03), CENTER[1] + rnd.uniform(-0.03, 0.03)
    m_per_deg_lat = 111_320.0
    m_per_deg_lng = 111_320.0 * math.cos(math.radians(lat0))
    amplitude = max(5.0, climb_per_km * distance_m / 1000 / 4)
    lat, lng, alt, hr, vel, cad, dist, time = [], [], [], [], [], [], [], []
    done = 0.0
    for t in range(seconds):
        phase = done / distance_m * 2 * math.pi if distance_m else 0
        wobble = 1 + 0.12 * math.sin(phase * 5)
        lat.append(round(lat0 + radius_m * wobble * math.sin(phase) / m_per_deg_lat, 6))
        lng.append(round(lng0 + radius_m * wobble * (math.cos(phase) - 1) / m_per_deg_lng, 6))
        elevation = 300 + amplitude * (1 - math.cos(phase * 2))
        slope = amplitude * 2 * math.sin(phase * 2) * 2 * math.pi / max(distance_m, 1)
        speed = max(1.0, speed_kmh / 3.6 * (1 - 4 * slope) + rnd.uniform(-0.15, 0.15))
        warm = min(1.0, t / 600)
        alt.append(round(elevation, 1))
        hr.append(round(105 + 40 * warm + 300 * max(slope, 0) + rnd.uniform(-2, 2)))
        vel.append(round(speed, 2))
        cad.append(round(82 + rnd.uniform(-2, 2)))
        dist.append(round(done, 1))
        time.append(t)
        done += speed
    # Quelques secondes sans altitude, comme une vraie montre.
    for i in range(min(len(alt), 1200), min(len(alt), 1215)):
        alt[i] = None
    return {"lat": lat, "lng": lng, "altitude": alt, "heartrate": hr, "velocity_smooth": vel,
            "cadence": cad, "distance": dist, "time": time}


STREAM_TYPES = ["time", "distance", "heartrate", "velocity_smooth", "cadence", "altitude", "latlng"]


def _half_cooper(seed: int) -> dict[str, list]:
    """Demi-Cooper d'essai : 20 min d'échauffement, 6 min à fond (≈ 14,5 km/h), 10 min de retour au calme."""
    return _track(seed, [(20 * 60, 9.5, 128, 145), (6 * 60, 14.5, 160, 189), (10 * 60, 8.5, 150, 120)])


def _threshold_test(seed: int) -> dict[str, list]:
    """Test de seuil d'essai : 20 min d'échauffement, 30 min régulières (≈ 12,4 km/h, FC 160 → 174,
    ≈ 170 sur les 20 dernières minutes), 10 min de retour au calme."""
    return _track(seed, [(20 * 60, 9.5, 125, 148), (30 * 60, 12.4, 160, 174), (10 * 60, 8.5, 160, 120)])


def _track(seed: int, phases: list[tuple[int, float, int, int]]) -> dict[str, list]:
    """Séance sur piste de 400 m : (durée en s, vitesse en km/h, FC de début, FC de fin) par phase."""
    rnd = random.Random(seed)
    lat0, lng0 = CENTER[0] + 0.01, CENTER[1] - 0.01
    radius_m = 400 / (2 * math.pi)  # piste de 400 m
    m_per_deg_lng = 111_320.0 * math.cos(math.radians(lat0))
    lat, lng, alt, hr, vel, cad, dist, time = [], [], [], [], [], [], [], []
    done, t = 0.0, 0
    for seconds, speed_kmh, hr_start, hr_end in phases:
        for step in range(seconds):
            phase = done / 400 * 2 * math.pi
            speed = speed_kmh / 3.6 + rnd.uniform(-0.08, 0.08)
            lat.append(round(lat0 + radius_m * math.sin(phase) / 111_320.0, 6))
            lng.append(round(lng0 + radius_m * (math.cos(phase) - 1) / m_per_deg_lng, 6))
            alt.append(300.0)
            hr.append(round(hr_start + (hr_end - hr_start) * step / seconds + rnd.uniform(-1.5, 1.5)))
            vel.append(round(speed, 2))
            cad.append(round(80 + speed_kmh * 0.7 + rnd.uniform(-2, 2)))
            dist.append(round(done, 1))
            time.append(t)
            done += speed
            t += 1
    return {"lat": lat, "lng": lng, "altitude": alt, "heartrate": hr, "velocity_smooth": vel,
            "cadence": cad, "distance": dist, "time": time}


def _summary(activity_id: str, name: str, kind: str, start: datetime, data: dict[str, list]) -> dict:
    seconds = len(data["time"])
    ups = sum(max(0.0, (b or 0) - (a or 0)) for a, b in zip(data["altitude"], data["altitude"][1:]) if a and b)
    heart = data["heartrate"]
    return {
        "id": activity_id,
        "name": name,
        "type": kind,
        "start_date_local": start.isoformat(),
        "start_date": (start - timedelta(hours=1)).isoformat() + "Z",
        "distance": data["distance"][-1],
        "moving_time": seconds,
        "elapsed_time": seconds + 60,
        "total_elevation_gain": round(ups),
        "total_elevation_loss": round(ups),
        "average_speed": round(data["distance"][-1] / seconds, 2),
        "max_speed": max(data["velocity_smooth"]),
        "average_heartrate": round(sum(heart) / len(heart)),
        "max_heartrate": max(heart),
        "average_cadence": 82,
        "calories": round(seconds / 60 * 11),
        "icu_training_load": round(seconds / 60 * (0.9 if kind == "Ride" else 1.1)),
        "device_name": "Montre d'essai",
        "source": "GARMIN_CONNECT",
        "feel": 2,
        "icu_intervals": [],
        "icu_lap_count": 1,
        # Le vrai Intervals.icu annonce ses courbes : OpenCoach ne demande que celles-là.
        "stream_types": STREAM_TYPES,
    }


def build_data(today: date) -> tuple[dict[str, dict], dict[str, dict], list[dict]]:
    activities: dict[str, dict] = {}
    streams: dict[str, dict] = {}
    monday = today - timedelta(days=today.weekday()) - timedelta(weeks=WEEKS - 1)
    number = 0
    for week in range(WEEKS):
        for weekday, name, kind, minutes, speed, climb in WEEK_TEMPLATE:
            day = monday + timedelta(weeks=week, days=weekday - 1)
            if day > today:
                continue
            number += 1
            seconds = int(minutes * 60 * (0.9 + 0.05 * (week % 3)))
            data = _loop(seconds, speed, climb, seed=number)
            activity_id = f"i9{number:05d}"
            start = datetime.combine(day, datetime.min.time()).replace(hour=7 if "Morning" in name else 12 if "Lunch" in name else 18)
            activities[activity_id] = _summary(activity_id, name, kind, start, data)
            streams[activity_id] = data
    # Un demi-Cooper aujourd'hui à 10 h, pour essayer la lecture des tests de terrain.
    cooper = _half_cooper(seed=99)
    cooper_id = f"i8{today:%Y%m%d}"
    activities[cooper_id] = _summary(
        cooper_id, "Morning Run", "Run", datetime.combine(today, datetime.min.time()).replace(hour=10), cooper,
    )
    streams[cooper_id] = cooper
    # Et un test de seuil à 15 h, pour essayer la lecture du test de 30 minutes.
    threshold = _threshold_test(seed=98)
    threshold_id = f"i7{today:%Y%m%d}"
    activities[threshold_id] = _summary(
        threshold_id, "Afternoon Run", "Run", datetime.combine(today, datetime.min.time()).replace(hour=15), threshold,
    )
    streams[threshold_id] = threshold
    wellness: list[dict] = []
    rnd = random.Random(7)
    ctl, atl = 42.0, 45.0
    loads = {}
    for activity in activities.values():
        key = activity["start_date_local"][:10]
        loads[key] = loads.get(key, 0) + activity["icu_training_load"]
    for offset in range(WEEKS * 7, -1, -1):
        day = today - timedelta(days=offset)
        load = loads.get(day.isoformat(), 0)
        ctl += (load - ctl) / 42
        atl += (load - atl) / 7
        wellness.append({
            "id": day.isoformat(),
            "restingHR": 48 + rnd.randint(-2, 3),
            "hrv": 55 + rnd.randint(-8, 8),
            "sleepSecs": int((7.2 + rnd.uniform(-0.8, 0.7)) * 3600),
            "sleepScore": 70 + rnd.randint(-10, 15),
            "readiness": 65 + rnd.randint(-15, 25),
            "vo2max": 52,
            "ctl": round(ctl, 1),
            "atl": round(atl, 1),
            "rampRate": 1.2,
            "steps": 8000 + rnd.randint(-2000, 4000),
            "updated": datetime.now().isoformat(),
        })
    return activities, streams, wellness


class FakeIntervals(BaseHTTPRequestHandler):
    activities: dict[str, dict] = {}
    streams: dict[str, dict] = {}
    wellness: list[dict] = []
    events: dict[str, dict] = {}
    next_event = 1000

    def log_message(self, fmt: str, *args) -> None:  # noqa: D401 - journal court
        print(f"[faux Intervals] {self.command} {self.path.split('?')[0]} → {args[1] if len(args) > 1 else ''}")

    def _send(self, status: int, payload: object) -> None:
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _authorised(self) -> bool:
        if self.headers.get("Authorization", "").startswith("Basic "):
            return True
        self._send(401, {"error": "clé absente"})
        return False

    def _range(self) -> tuple[str, str]:
        query = parse_qs(urlparse(self.path).query)
        return query.get("oldest", ["0000"])[0], query.get("newest", ["9999"])[0] + "T99"

    def do_GET(self) -> None:  # noqa: N802
        path = urlparse(self.path).path
        if path == "/_fake/events":
            return self._send(200, sorted(self.events.values(), key=lambda e: e.get("start_date_local", "")))
        if not self._authorised():
            return None
        base = f"/api/v1/athlete/{ATHLETE_ID}"
        if path == base:
            return self._send(200, {"id": ATHLETE_ID, "name": "Athlète d'essai"})
        if path == f"{base}/activities":
            oldest, newest = self._range()
            found = [a for a in self.activities.values() if oldest <= a["start_date_local"] <= newest]
            return self._send(200, sorted(found, key=lambda a: a["start_date_local"], reverse=True))
        if path == f"{base}/wellness":
            oldest, newest = self._range()
            return self._send(200, [w for w in self.wellness if oldest <= w["id"] <= newest])
        if path == f"{base}/events":
            return self._send(200, list(self.events.values()))
        parts = path.split("/")
        if len(parts) >= 5 and parts[3] == "activity" and parts[4] in self.activities:
            activity_id = parts[4]
            if len(parts) == 5:
                return self._send(200, self.activities[activity_id])
            if parts[5] == "streams.json":
                wanted = parse_qs(urlparse(self.path).query).get("types", [""])[0].split(",")
                data = self.streams[activity_id]
                result = []
                for kind in wanted:
                    if kind == "latlng":
                        result.append({"type": "latlng", "data": data["lat"], "data2": data["lng"]})
                    elif kind in data:
                        result.append({"type": kind, "data": data[kind]})
                return self._send(200, result)
        return self._send(404, {"error": f"inconnu : {path}"})

    def _body(self) -> object:
        length = int(self.headers.get("Content-Length", "0"))
        return json.loads(self.rfile.read(length) or b"null")

    def do_POST(self) -> None:  # noqa: N802
        if not self._authorised():
            return None
        if urlparse(self.path).path == f"/api/v1/athlete/{ATHLETE_ID}/events/bulk":
            saved = []
            for event in self._body() or []:
                external = event.get("external_id")
                current = next((e for e in self.events.values() if external and e.get("external_id") == external), None)
                if current is None:
                    FakeIntervals.next_event += 1
                    current = {"id": FakeIntervals.next_event}
                current.update(event)
                self.events[str(current["id"])] = current
                saved.append(current)
            print(f"[faux Intervals] séances reçues : {[e.get('name') for e in saved]}")
            return self._send(200, saved)
        return self._send(404, {"error": "inconnu"})

    def do_PUT(self) -> None:  # noqa: N802
        if not self._authorised():
            return None
        if urlparse(self.path).path == f"/api/v1/athlete/{ATHLETE_ID}/events/bulk-delete":
            ids = {item.get("external_id") for item in self._body() or []}
            removed = [key for key, event in self.events.items() if event.get("external_id") in ids]
            for key in removed:
                del self.events[key]
            return self._send(200, len(removed))
        return self._send(404, {"error": "inconnu"})


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--port", type=int, default=18555)
    args = parser.parse_args()
    FakeIntervals.activities, FakeIntervals.streams, FakeIntervals.wellness = build_data(date.today())
    print(f"[faux Intervals] {len(FakeIntervals.activities)} sorties, {len(FakeIntervals.wellness)} nuits, "
          f"http://127.0.0.1:{args.port}/api/v1 (athlète {ATHLETE_ID})")
    ThreadingHTTPServer(("127.0.0.1", args.port), FakeIntervals).serve_forever()


if __name__ == "__main__":
    main()
