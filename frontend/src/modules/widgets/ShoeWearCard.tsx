/**
 * Usure des chaussures : un anneau par paire en service (kilomètres sur
 * durée de vie), orange quand la paire approche de sa fin. Les trois
 * paires les plus usées, la page Matériel au toucher.
 */

import { RingGauge } from '../../components/charts/RingGauge'
import { useAthleteProfile } from '../../core/profile'
import { Card, CardChevron } from '../../components/ui/Card'
import { openPath } from './openPath'
import { shoeWear } from './shoeWear'

export function ShoeWearCard() {
  const { equipment } = useAthleteProfile()
  const shoes = equipment.shoes
    .filter(shoe => shoe.active)
    .map(shoe => ({ shoe, ...shoeWear(shoe) }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 3)
  if (shoes.length === 0) return null

  return (
    <Card onOpen={() => openPath('/equipment')} openLabel="Tes chaussures : ouvrir Matériel">
        <div className="flex min-h-6 items-center justify-between gap-3">
          <span className="text-[13px] font-semibold text-[var(--oc-muted)]">Tes chaussures</span>
          <span className="flex items-center gap-1 text-[13px] text-[var(--oc-muted)]">km / durée de vie <CardChevron /></span>
        </div>
        <ul className="mt-2.5 space-y-2.5">
          {shoes.map(({ shoe, share, life, worn }) => {
            const color = worn ? 'var(--oc-zone-4)' : 'var(--oc-accent)'
            return (
              <li key={shoe.id} className="flex items-center gap-3">
                <RingGauge value={share} size={36} stroke={5} sweep={360} color={color} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-[var(--oc-text)]">
                    {[shoe.brand, shoe.model].filter(Boolean).join(' ')}
                  </span>
                  <span className="block text-[13px] tabular-nums text-[var(--oc-muted)]">
                    {Math.round(shoe.distanceKm).toLocaleString('fr-FR')} / {life.toLocaleString('fr-FR')} km
                    {worn && (share >= 1 ? ' · durée de vie dépassée' : ' · à remplacer bientôt')}
                  </span>
                </span>
                <span className="text-[14px] font-semibold tabular-nums" style={{ color }}>
                  {Math.min(999, Math.round(share * 100))} %
                </span>
              </li>
            )
          })}
        </ul>
    </Card>
  )
}
