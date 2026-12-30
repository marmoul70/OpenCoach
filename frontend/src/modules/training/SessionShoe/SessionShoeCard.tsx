/**
 * « Ta paire » sur la page d'une séance de course à faire : la paire proposée par le coach
 * (route ou trail, préférée pour les séances clés, rotation sinon), que l'athlète peut changer.
 * La paire choisie est reprise quand la sortie du jour arrive.
 */

import { Check, Footprints } from 'lucide-react'
import { useEffect, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { CARD, CARD_TITLE } from '../../activities/ActivityDetailPage/styles'
import { fetchSessionShoe, saveSessionShoe, shoeLine, type SessionShoe } from './sessionShoeApi'
import { ErrorText } from '../../../components/ui/ErrorText'

export function SessionShoeCard({ sessionId }: { sessionId: string }) {
  const [data, setData] = useState<SessionShoe | null>(null)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    fetchSessionShoe(sessionId).then(value => { if (active) setData(value) }).catch(() => undefined)
    return () => { active = false }
  }, [sessionId])

  if (!data || !data.shoes.length) return null
  const current = data.shoes.find(shoe => shoe.id === data.shoe_id)

  const choose = (shoeId: string | null) => {
    setSaving(true)
    setError(null)
    saveSessionShoe(sessionId, shoeId)
      .then(value => { setData(value); setOpen(false) })
      .catch(() => setError('Impossible de changer la paire. Réessaie.'))
      .finally(() => setSaving(false))
  }

  return (
    <section className={CARD} aria-label="Ta paire">
      <div className="flex items-center justify-between gap-3">
        <h2 className={`${CARD_TITLE} flex items-center gap-2`}>
          <Footprints className="h-5 w-5 text-[var(--oc-accent)]" aria-hidden="true" />
          Ta paire
        </h2>
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="oc-tap rounded-full px-3 py-1.5 text-[14px] font-semibold text-[var(--oc-accent)] hover:bg-[var(--oc-accent-soft)]">
          Changer
        </button>
      </div>
      {current ? (
        <>
          <p className="mt-2 text-[16px] font-bold text-[var(--oc-text)]">{current.label}</p>
          <p className="text-[14px] text-[var(--oc-text-secondary)]">{data.reason}</p>
          <p className="mt-1 text-[13px] text-[var(--oc-muted)]">{data.chosen ? 'Choisie par toi' : 'Proposée par le coach'} · {shoeLine(current)}</p>
        </>
      ) : (
        <p className="mt-2 text-[14px] text-[var(--oc-text-secondary)]">Aucune paire de ce type dans ton matériel : choisis-en une.</p>
      )}

      {open && (
        <PagePanel eyebrow="Ta paire" title="Choisir la paire" onClose={() => setOpen(false)}>
          <p className="text-[14px] text-[var(--oc-text-secondary)]">La paire choisie sera reprise pour la sortie de ce jour-là.</p>
          <ul className="mt-3 space-y-2">
            {data.shoes.map(shoe => {
              const selected = shoe.id === data.shoe_id
              return (
                <li key={shoe.id}>
                  <button
                    type="button"
                    disabled={saving}
                    aria-pressed={selected}
                    onClick={() => choose(shoe.id)}
                    className={`flex w-full items-center gap-3 rounded-[12px] border p-3 text-left transition ${selected ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]' : 'border-[var(--oc-border)] hover:border-[var(--oc-accent)]'}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{shoe.label}</span>
                      <span className="block text-[13px] text-[var(--oc-muted)]">
                        {shoeLine(shoe)}{shoe.id === data.proposed_id ? ' · proposée par le coach' : ''}
                      </span>
                    </span>
                    {selected && <Check className="h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>
          {data.chosen && (
            <button type="button" disabled={saving} onClick={() => choose(null)} className="mt-4 w-full rounded-full border border-[var(--oc-border)] px-4 py-2.5 text-[15px] font-semibold text-[var(--oc-text)] hover:border-[var(--oc-accent)]">
              Revenir à la paire proposée
            </button>
          )}
          {error && <ErrorText className="mt-3">{error}</ErrorText>}
        </PagePanel>
      )}
    </section>
  )
}
