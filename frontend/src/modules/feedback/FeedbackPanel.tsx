/**
 * « Signaler un problème ou une idée » : message à l'administrateur, et ses
 * réponses. Seuls le texte, la page ouverte et la version partent.
 */

import { Lightbulb, MessageSquareWarning } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { useToast } from '../../components/ui/ToastProvider'
import { CANCEL, Field, INPUT, SAVE } from '../races/formStyles'
import { fetchMyFeedback, formatMessageDate, sendFeedback, type FeedbackKind, type FeedbackMessage } from './feedbackApi'
import { ErrorText } from '../../components/ui/ErrorText'

const CHOICES: { kind: FeedbackKind, label: string, hint: string, icon: typeof Lightbulb }[] = [
  { kind: 'problem', label: 'Un problème', hint: 'Quelque chose ne marche pas', icon: MessageSquareWarning },
  { kind: 'idea', label: 'Une idée', hint: 'Une envie, une amélioration', icon: Lightbulb },
]

export function FeedbackPanel({ open, page, onClose }: { open: boolean, page: string, onClose: () => void }) {
  const { toast } = useToast()
  const [kind, setKind] = useState<FeedbackKind>('problem')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [history, setHistory] = useState<FeedbackMessage[] | null>(null)

  useEffect(() => {
    if (!open) return
    let active = true
    setError(null)
    fetchMyFeedback().then(rows => { if (active) setHistory(rows) }).catch(() => { if (active) setHistory([]) })
    return () => { active = false }
  }, [open])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const sent = await sendFeedback(kind, message.trim(), page)
      setHistory(current => [sent, ...(current ?? [])])
      setMessage('')
      toast({ type: 'success', title: 'Message envoyé', message: 'Merci ! Tu recevras une notification à la réponse.' })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Le message n’est pas parti. Réessaie.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PagePanel open={open} eyebrow="Écrire à l’administrateur" title="Un problème ou une idée" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div role="radiogroup" aria-label="Type de message" className="grid grid-cols-2 gap-2">
          {CHOICES.map(choice => {
            const active = kind === choice.kind
            return (
              <button
                key={choice.kind}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setKind(choice.kind)}
                className={`flex min-h-[72px] flex-col items-start gap-1 rounded-[12px] border px-3 py-2.5 text-left transition ${
                  active
                    ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]'
                    : 'border-[var(--oc-border)] bg-[var(--oc-surface)] hover:bg-[var(--oc-surface-hover)]'
                }`}
              >
                <span className={`flex items-center gap-1.5 text-[15px] font-semibold ${active ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-text)]'}`}>
                  <choice.icon className="h-4 w-4" aria-hidden="true" />
                  {choice.label}
                </span>
                <span className="text-[13px] leading-snug text-[var(--oc-muted)]">{choice.hint}</span>
              </button>
            )
          })}
        </div>
        <Field label="Ton message">
          <textarea
            className={`${INPUT} h-auto min-h-[132px] py-2.5`}
            maxLength={2000}
            required
            value={message}
            placeholder={kind === 'problem' ? 'Ce que tu faisais, ce qui s’est passé…' : 'Ce qui te serait utile…'}
            onChange={event => setMessage(event.target.value)}
          />
        </Field>
        <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
          Seuls ton message, la page où tu étais et la version d’OpenCoach sont envoyés. Aucune donnée d’entraînement.
        </p>
        {error && <ErrorText>{error}</ErrorText>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={SAVE} disabled={busy || !message.trim()}>{busy ? 'Envoi…' : 'Envoyer'}</button>
          <button type="button" className={CANCEL} onClick={onClose}>Fermer</button>
        </div>
      </form>

      {history && history.length > 0 && (
        <section className="mt-7" aria-label="Tes messages">
          <h3 className="mb-2 text-[14px] font-semibold text-[var(--oc-muted)]">Tes messages</h3>
          <ul className="space-y-3">
            {history.map(item => (
              <li key={item.id} className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3">
                <p className="text-[13px] text-[var(--oc-muted)]">
                  {item.kind === 'problem' ? 'Problème' : 'Idée'} · {formatMessageDate(item.created_at)}
                </p>
                <p className="mt-1 whitespace-pre-line break-words text-[15px] text-[var(--oc-text)]">{item.message}</p>
                {item.reply ? (
                  <div className="mt-2.5 rounded-[10px] bg-[var(--oc-accent-soft)] px-3 py-2">
                    <p className="text-[13px] font-semibold text-[var(--oc-accent)]">
                      Réponse{item.replied_at ? ` · ${formatMessageDate(item.replied_at)}` : ''}
                    </p>
                    <p className="mt-0.5 whitespace-pre-line break-words text-[15px] text-[var(--oc-text)]">{item.reply}</p>
                  </div>
                ) : (
                  <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Pas encore de réponse.</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </PagePanel>
  )
}
