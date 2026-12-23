/** « Z1-Z2 · 60–153 bpm » : le bas de la zone 1 (la FC de repos) n'aide pas, on dit « < 153 bpm ». */
export function heroZone(zone: string): string {
  const match = /^Z1\s*[-–]\s*(Z\d)\s*·\s*\d+\s*[-–]\s*(\d+)\s*bpm$/.exec(zone.trim())
  return match ? `< ${match[2]} bpm` : zone
}
