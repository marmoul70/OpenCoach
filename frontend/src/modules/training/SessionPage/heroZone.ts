import { readableZone } from '../../today/zones'

/** « Z1-Z2 · 60–153 bpm » : le bas de la zone 1 (la FC de repos) n'aide pas, on dit « < 153 bpm ». */
export function heroZone(zone: string): string {
  return readableZone(zone) ?? zone
}
