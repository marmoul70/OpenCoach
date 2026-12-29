/**
 * Page d'un chrono en solo (objectif « Préparer un 5 km / 10 km ») : comment le
 * courir sans dossard pour que le temps soit juste. Le résultat se note comme
 * pour une course ; le coach en déduit une VMA, appliquée seulement au toucher.
 */

import { Timer } from 'lucide-react'

const tips = (distanceKm: number) => [
  `Choisis un parcours plat et mesuré : une piste (${(distanceKm * 2.5).toLocaleString('fr-FR')} tours de 400 m), une voie verte ou une boucle que ta montre connaît bien.`,
  'Échauffe-toi 15 à 20 minutes, avec quelques accélérations à la fin.',
  'Pars à l’allure visée, pas plus vite : le premier kilomètre trop rapide se paie à la fin.',
  'Cours à fond jusqu’au bout, puis note ton temps dans « Alors, cette course ? », qui apparaît ici le jour même.',
]

export function TimeTrialCard({ distanceKm }: { distanceKm: number }) {
  return (
    <section aria-label="Ton chrono en solo" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          <Timer className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Ton chrono en solo</h2>
          <p className="text-[14px] text-[var(--oc-text-secondary)]">{distanceKm} km à fond, sans dossard : le coach le prépare comme une course.</p>
        </div>
      </div>
      <ul className="mt-3 space-y-2">
        {tips(distanceKm).map(tip => (
          <li key={tip} className="flex gap-2 text-[14px] leading-snug text-[var(--oc-text)]">
            <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--oc-accent)]" />
            {tip}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] text-[var(--oc-text-secondary)]">Ton temps donnera une estimation de ta VMA : tu choisiras de la garder ou non.</p>
    </section>
  )
}
