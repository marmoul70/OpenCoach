"""« Trouver une pente » : règles pures, données neutres, aucun appel réseau."""

from types import SimpleNamespace

from opencoach.integrations.overpass import parse_ways
from opencoach.planning import slope_finder as rules
from opencoach.planning.race_course import haversine_m
from opencoach.training.climb_profile import generic_factor

# Une rue fictive vers le nord : 1 degré de latitude ≈ 111 km.
_LAT, _LON = 45.0, 5.0


def _track(profile):
    """Points tous les 25 m vers le nord, altitudes données par segment (pente %, longueur m)."""

    points = [(_LAT, _LON, 300.0)]
    for grade, length in profile:
        for _ in range(int(length / 25)):
            lat, lon, ele = points[-1]
            points.append((lat + 25 / 111_195, lon, ele + 25 * grade / 100))
    return points


def test_trouve_une_cote_de_huit_pourcent_entre_deux_replats():
    climbs = rules.find_climbs(
        _track([(0, 300), (8, 500), (0, 300)]), low=6, high=10, min_length=400, smooth=0, both_ways=False,
    )
    assert len(climbs) == 1
    climb = climbs[0]
    assert 450 <= climb.length_m <= 550
    assert 7.5 <= climb.avg_grade <= 8.5
    assert climb.gain_m == 40


def test_trop_raide_ou_trop_courte_ecartee():
    steep = rules.find_climbs(_track([(0, 200), (14, 500), (0, 200)]), low=6, high=10, min_length=400, smooth=0)
    short = rules.find_climbs(_track([(0, 200), (8, 200), (0, 200)]), low=6, high=10, min_length=400, smooth=0)
    assert steep == []
    assert short == []


def test_lue_a_l_envers_une_descente_devient_une_montee():
    descent = _track([(0, 200), (-8, 500), (0, 200)])
    assert rules.find_climbs(descent, low=6, high=10, min_length=400, smooth=0, both_ways=False) == []
    assert len(rules.find_climbs(descent, low=6, high=10, min_length=400, smooth=0, both_ways=True)) == 1


def test_meme_cote_courue_plusieurs_fois_une_seule_ligne():
    track = _track([(0, 200), (8, 500), (0, 200)])
    first = rules.find_climbs(track, low=6, high=10, min_length=400, smooth=0, both_ways=False)[0]
    shorter = rules.find_climbs(track[2:-6], low=6, high=10, min_length=400, smooth=0, both_ways=False)[0]
    merged = rules.merge_runs([first, shorter])
    assert len(merged) == 1
    assert merged[0].runs == 2


def test_passages_par_le_pied_puis_le_haut():
    track = _track([(0, 200), (8, 500), (0, 200)])
    climb = rules.find_climbs(track, low=6, high=10, min_length=400, smooth=0, both_ways=False)[0]
    assert rules.passes_through(rules.TrackIndex(track), climb)
    elsewhere = [(lat + 0.05, lon, ele) for lat, lon, ele in track]
    assert not rules.passes_through(rules.TrackIndex(elsewhere), climb)
    # Dans l'autre sens (descente), ce n'est pas un passage en montée.
    assert not rules.passes_through(rules.TrackIndex(list(reversed(track))), climb)


def test_fourchette_de_la_seance_sinon_zone_type():
    assert rules.session_band("uphill_threshold", "Choisis une côte entre 6 et 14 % pour travailler.") == (6, 14)
    assert rules.session_band("uphill_strength", "Sans précision.") == (10, 15)
    assert rules.zone_band("hill") == (6, 10)


def test_longueur_estimee_d_apres_la_duree_et_l_allure():
    target = rules.rep_target({"intervals": [{
        "repetitions": 2, "work_duration": 8, "work_unit": "minutes",
        "recovery_duration": 3, "recovery_unit": "minutes",
    }]})
    assert target == rules.RepTarget(2, 480.0, None, 180.0)
    estimate = rules.estimate_length(
        target, session_type="uphill_threshold", vma_kmh=15.0, band=(6, 10), factor=generic_factor,
    )
    # Seuil à 84,5 % de 15 km/h, ralenti par une pente de 7,6 % : environ 7,2 km/h sur 8 min.
    assert 900 <= estimate.meters <= 1050
    assert estimate.return_seconds > target.recovery_seconds
    assert "la récupération dure le temps du retour" in estimate.note


def test_repetition_en_distance_gardee_telle_quelle():
    target = rules.rep_target({"intervals": [{"repetitions": 6, "work_distance_meters": 200}]})
    estimate = rules.estimate_length(
        target, session_type="uphill_strength", vma_kmh=15.0, band=(10, 15), factor=generic_factor,
    )
    assert estimate.meters == 200


def _way(nodes, positions, name=None):
    return SimpleNamespace(nodes=tuple(nodes), positions=tuple(positions), name=name)


def test_une_rue_coupee_au_carrefour_est_recollee():
    north = [(_LAT + i * 0.001, _LON) for i in range(4)]
    chains = rules.chain_ways([
        _way([1, 2], north[:2], "Rue A"),
        _way([2, 3, 4], north[1:], "Rue A"),
        # Rue perpendiculaire au même carrefour : elle ne prolonge pas la première.
        _way([2, 9], [north[1], (_LAT + 0.001, _LON + 0.002)], "Rue B"),
    ])
    longest = max(chains, key=lambda chain: len(chain.positions))
    assert len(longest.positions) == 4
    assert longest.name == "Rue A"
    assert len(chains) == 2


def test_carte_sans_ponts_ni_chemins_prives():
    answer = {"elements": [
        {"type": "way", "nodes": [1, 2], "tags": {"highway": "path", "name": "Sentier"},
         "geometry": [{"lat": 45.0, "lon": 5.0}, {"lat": 45.001, "lon": 5.0}]},
        {"type": "way", "nodes": [3, 4], "tags": {"highway": "residential", "bridge": "yes"},
         "geometry": [{"lat": 45.0, "lon": 5.1}, {"lat": 45.001, "lon": 5.1}]},
        {"type": "way", "nodes": [5, 6], "tags": {"highway": "track", "access": "private"},
         "geometry": [{"lat": 45.0, "lon": 5.2}, {"lat": 45.001, "lon": 5.2}]},
    ]}
    ways = parse_ways(answer)
    assert [way.name for way in ways] == ["Sentier"]


def test_m_y_emmener_depart_pied_puis_sommet(monkeypatch):
    from opencoach.integrations import route_planner
    from opencoach.services import slope_finder as service

    climb = _track([(8, 500)])
    monkeypatch.setattr(route_planner, "routed_leg", lambda start, end, surface: [(*start, 290.0), (*end, 300.0)])
    draft = service.route_draft((_LAT - 0.01, _LON), climb, "Côte test")
    assert draft["anchors"][1] == [climb[0][0], climb[0][1]]
    assert draft["anchors"][2] == [climb[-1][0], climb[-1][1]]
    assert [leg["mode"] for leg in draft["legs"]] == ["trail", "import"]
    # Repères du pied et du haut, gardés par COROS (la montre prévient à l'approche).
    assert [(w["name"], w["latitude"], w["longitude"]) for w in draft["waypoints"]] == [
        ("Début côte", round(climb[0][0], 6), round(climb[0][1], 6)),
        ("Haut côte", round(climb[-1][0], 6), round(climb[-1][1], 6)),
    ]
    # Une descente (trace du haut vers le bas) porte les noms de la descente.
    descent = list(reversed(climb))
    names = [w["name"] for w in service.route_draft((_LAT - 0.01, _LON), descent, "Descente test")["waypoints"]]
    assert names == ["Début descente", "Bas descente"]


def test_m_y_emmener_sans_itineraire_ligne_droite(monkeypatch):
    from opencoach.integrations import route_planner
    from opencoach.services import slope_finder as service

    def refuse(*_args, **_kwargs):
        raise route_planner.RouteLegError("Aucun chemin.")

    monkeypatch.setattr(route_planner, "routed_leg", refuse)
    draft = service.route_draft((_LAT - 0.01, _LON), _track([(8, 500)]), "Côte test")
    assert draft["legs"][0]["mode"] == "straight"
    assert len(draft["legs"][0]["points"]) == 2


def _estimate(meters=1250, work=480.0, back=420, recovery=180.0):
    return rules.LengthEstimate(
        meters=meters, speed_kmh=9.3, grade=9.2, work_seconds=work,
        return_seconds=back, recovery_seconds=recovery, note="",
    )


def test_seance_sur_la_cote_aller_repetitions_retour():
    plan = rules.workout_plan(
        climb_m=850, approach_m=1650, back_m=1650, repetitions=2, estimate=_estimate(),
        warmup_seconds=1200, after_seconds=1860, planned_seconds=4200, easy_speed=15 * 0.65 / 3.6, downhill=False,
    )
    assert plan.rep_m == 850
    assert plan.work_seconds == 480
    # Retour au pied en trottinant, plus long que les 3 min prévues.
    assert plan.rest_seconds > 180
    text = " ".join(plan.notes)
    assert "termine l'échauffement sur place" in text
    assert "moins que la longueur visée (1250 m)" in text
    assert "ajoute" in text and "footing tranquille" in text
    assert "de plus, à cause des trajets" in text


def test_cote_tout_pres_et_plus_longue_que_la_repetition():
    plan = rules.workout_plan(
        climb_m=2000, approach_m=3500, back_m=3500, repetitions=3, estimate=_estimate(),
        warmup_seconds=1200, after_seconds=600, planned_seconds=4200, easy_speed=15 * 0.65 / 3.6, downhill=False,
    )
    assert plan.rep_m == 1250
    text = " ".join(plan.notes)
    assert "Chaque répétition s'arrête vers 1250 m" in text
    # 3,5 km à 9,75 km/h : 21 min 30 pour 20 min d'échauffement ; avec la marge de 12,5 % → 25 min.
    assert plan.warmup_needed_minutes == 25
    assert "allonge l'échauffement à 25 min" in text
    assert "dure plus que la fin de séance prévue" in text


def test_couper_un_trace_a_une_longueur():
    track = _track([(8, 1000)])
    cut = rules.cut_to_length(track, 400)
    assert 400 <= rules.track_length(cut) < 430


def test_parcours_complet_part_et_revient_au_lieu_choisi(monkeypatch):
    from types import SimpleNamespace

    from opencoach.integrations import route_planner
    from opencoach.services import slope_finder as service

    monkeypatch.setattr(route_planner, "routed_leg", lambda start, end, surface: [(*start, 290.0), (*end, 300.0)])
    monkeypatch.setattr(
        service, "_session_estimate",
        lambda *_args: ((6, 14), rules.RepTarget(2, 480.0, None, 180.0), _estimate(), 15.0),
    )
    session = SimpleNamespace(
        type="uphill_threshold", duration_minutes=70, description="",
        prescription={"blocks": [
            {"phase": "warmup", "duration_minutes": 20}, {"phase": "main", "duration_minutes": 19},
            {"phase": "easy", "duration_minutes": 21}, {"phase": "cooldown", "duration_minutes": 10},
        ]},
    )
    start = (_LAT - 0.01, _LON)
    monkeypatch.setattr(service, "_router", lambda start: None)
    result = service.session_workout(None, None, session, start, _track([(8, 600)]), "Côte test")
    draft, plan = result["draft"], result["plan"]
    assert draft["anchors"][0] == list(start) and draft["anchors"][-1] == list(start)
    assert len(draft["legs"]) == len(draft["anchors"]) - 1 == 2 + 2 * 2
    assert plan["after_seconds"] == 31 * 60
    # Repère au début de l'effort (pied) et au bout de la répétition.
    assert [w["name"] for w in draft["waypoints"]] == ["Début côte", "Haut côte"]
    foot = _track([(8, 600)])[0]
    assert (draft["waypoints"][0]["latitude"], draft["waypoints"][0]["longitude"]) == (round(foot[0], 6), round(foot[1], 6))
    assert service.session_workout(None, None, SimpleNamespace(type="threshold"), start, _track([(8, 600)]), "x") is None



def test_echauffement_suffisant_rien_a_allonger():
    assert rules.needed_warmup_minutes(17 * 60, 20 * 60) is None
    assert rules.needed_warmup_minutes(19 * 60, 20 * 60) == 22
    assert rules.needed_warmup_minutes(19 * 60, None) is None


def test_detour_de_part_et_d_autre():
    a, b = (_LAT, _LON), (_LAT + 0.01, _LON)
    left = rules.detour_via(a, b, 3000, side=1)
    right = rules.detour_via(a, b, 3000, side=-1)
    # A→B vers le nord : à gauche = à l'ouest, à droite = à l'est.
    assert left[1] < _LON < right[1]
    via_sum = haversine_m(*a, *left) + haversine_m(*left, *b)
    assert abs(via_sum - 3000) < 30


def test_detour_vise_court_pour_arriver_avant_la_fin():
    assert rules.detour_fits(2850, 3250)
    assert not rules.detour_fits(3250, 3250)
    # Trop long compte double : 10 % de trop pèse plus que 10 % de moins.
    assert rules.detour_score(3250 * 0.975, 3250) > rules.detour_score(3250 * 0.775, 3250)


def test_detour_choisi_ou_chemin_direct(monkeypatch):
    from opencoach.services import slope_finder as service

    class Router:
        """Faux calcul d'itinéraire : tout droit par le point de passage."""

        local = True

        def __call__(self, positions):
            a, via, b = positions
            return SimpleNamespace(points=[(*a, 300.0), (*via, 310.0), (*b, 320.0)])

    a, b = (_LAT, _LON), (_LAT + 0.009, _LON)  # ~1 km
    direct = [(*a, 300.0), (*b, 320.0)]
    easy = 9.75 / 3.6
    legs = service._detoured(Router(), a, b, direct, 20 * 60 * easy, side=1, easy=easy)
    assert len(legs) == 2
    assert 0.82 * 3250 <= rules.track_length(legs[0]) + rules.track_length(legs[1]) <= 0.95 * 3250
    # Chemin direct déjà assez long : pas de détour.
    assert service._detoured(Router(), a, b, direct, 1000, side=1, easy=easy) == [direct]
    # Sans calcul d'itinéraire : chemin direct.
    assert service._detoured(None, a, b, direct, 20 * 60 * easy, side=1, easy=easy) == [direct]


def test_cote_trop_loin_pour_un_echauffement():
    plan = rules.workout_plan(
        climb_m=900, approach_m=12000, back_m=12000, repetitions=2, estimate=_estimate(),
        warmup_seconds=1200, after_seconds=1860, planned_seconds=4200, easy_speed=15 * 0.65 / 3.6, downhill=False,
    )
    assert plan.warmup_needed_minutes is None
    assert "trop loin pour un échauffement" in " ".join(plan.notes)


def test_aller_et_retour_passent_de_part_et_d_autre(monkeypatch):
    """Les deux détours ne passent jamais par le même point : l'aller d'un côté, le retour de l'autre."""

    from opencoach.integrations import route_planner
    from opencoach.services import slope_finder as service

    calls = []

    class Router:
        local = False

        def __call__(self, positions):
            calls.append(positions[1])
            a, via, b = positions
            return SimpleNamespace(points=[(*a, 300.0), (*via, 310.0), (*b, 320.0)])

    monkeypatch.setattr(route_planner, "routed_leg", lambda start, end, surface: [(*start, 290.0), (*end, 300.0)])
    monkeypatch.setattr(service, "_router", lambda start: Router())
    monkeypatch.setattr(
        service, "_session_estimate",
        lambda *_args: ((6, 14), rules.RepTarget(2, 480.0, None, 180.0), _estimate(), 15.0),
    )
    session = SimpleNamespace(
        type="uphill_threshold", duration_minutes=90, description="",
        prescription={"blocks": [
            {"phase": "warmup", "duration_minutes": 25}, {"phase": "main", "duration_minutes": 20},
            {"phase": "easy", "duration_minutes": 25}, {"phase": "cooldown", "duration_minutes": 10},
        ]},
    )
    start = (_LAT - 0.005, _LON)
    service.session_workout(None, None, session, start, _track([(8, 600)]), "Côte test")
    go, back = calls
    # Côte au nord du départ : un détour à l'ouest, l'autre à l'est.
    assert (go[1] - _LON) * (back[1] - _LON) < 0
