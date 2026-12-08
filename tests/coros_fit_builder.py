"""Encodeur FIT minimal pour les tests (aucun vrai fichier de sortie)."""

from __future__ import annotations

import struct
from datetime import datetime, timezone

FIT_EPOCH = datetime(1989, 12, 31, tzinfo=timezone.utc)

# (numéro de champ, taille, type de base, format struct)
RECORD_FIELDS = (
    (253, 4, 0x86, "I"),  # timestamp
    (5, 4, 0x86, "I"),  # distance (cm)
    (3, 1, 0x02, "B"),  # heart_rate
    (73, 4, 0x86, "I"),  # enhanced_speed (mm/s)
    (4, 1, 0x02, "B"),  # cadence (par jambe)
    (7, 2, 0x84, "H"),  # power
)
LAP_FIELDS = (
    (254, 2, 0x84, "H"),  # message_index
    (253, 4, 0x86, "I"),  # timestamp (fin du tour)
    (2, 4, 0x86, "I"),  # start_time
    (7, 4, 0x86, "I"),  # total_elapsed_time (ms)
    (8, 4, 0x86, "I"),  # total_timer_time (ms)
    (9, 4, 0x86, "I"),  # total_distance (cm)
    (15, 1, 0x02, "B"),  # avg_heart_rate
    (16, 1, 0x02, "B"),  # max_heart_rate
    (110, 4, 0x86, "I"),  # enhanced_avg_speed (mm/s)
    (21, 2, 0x84, "H"),  # total_ascent
)
SESSION_FIELDS = (
    (5, 1, 0x00, "B"),  # sport (1 = course)
)

_CRC_TABLE = (
    0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401,
    0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400,
)


def _crc(data: bytes) -> int:
    crc = 0
    for byte in data:
        for nibble in (byte & 0x0F, byte >> 4):
            tmp = _CRC_TABLE[crc & 0x0F]
            crc = (crc >> 4) & 0x0FFF
            crc = crc ^ tmp ^ _CRC_TABLE[nibble]
    return crc


def _definition(local: int, global_number: int, fields) -> bytes:
    body = struct.pack("<BBBHB", 0x40 | local, 0, 0, global_number, len(fields))
    for number, size, base, _ in fields:
        body += struct.pack("<BBB", number, size, base)
    return body


def _data(local: int, fields, values) -> bytes:
    body = struct.pack("<B", local)
    for (_, _, _, fmt), value in zip(fields, values, strict=True):
        body += struct.pack("<" + fmt, value)
    return body


def fit_time(moment: datetime) -> int:
    return int((moment - FIT_EPOCH).total_seconds())


def build_fit(
    *,
    start: datetime,
    records: list[tuple[int, float, int, float, int, int]],
    laps: list[tuple[int, int, float, int, int, float, int]],
    sport: int = 1,
) -> bytes:
    """Construit un FIT.

    ``records`` : (seconde, distance m, FC, vitesse m/s, cadence par
    jambe, puissance) ; ``laps`` : (début s, fin s, distance m, FC
    moyenne, FC max, vitesse moyenne m/s, D+).
    """

    base = fit_time(start)
    body = _definition(0, 20, RECORD_FIELDS)
    for second, distance, heart_rate, speed, cadence, power in records:
        body += _data(0, RECORD_FIELDS, (
            base + second,
            int(round(distance * 100)),
            heart_rate,
            int(round(speed * 1000)),
            cadence,
            power,
        ))
    body += _definition(1, 19, LAP_FIELDS)
    for index, (lap_start, lap_end, distance, avg_hr, max_hr, speed, ascent) in enumerate(laps):
        duration = (lap_end - lap_start) * 1000
        body += _data(1, LAP_FIELDS, (
            index,
            base + lap_end,
            base + lap_start,
            duration,
            duration,
            int(round(distance * 100)),
            avg_hr,
            max_hr,
            int(round(speed * 1000)),
            ascent,
        ))
    body += _definition(2, 18, SESSION_FIELDS)
    body += _data(2, SESSION_FIELDS, (sport,))

    header = struct.pack("<BBHI4s", 14, 0x20, 2140, len(body), b".FIT")
    header += struct.pack("<H", _crc(header))
    content = header + body
    return content + struct.pack("<H", _crc(content))
