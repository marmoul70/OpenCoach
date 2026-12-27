/**
 * Réglages → CoachIA : chaque athlète branche, s'il le veut, son propre
 * compte IA (abonnement Claude ou clé API Anthropic). Le secret part chiffré
 * sur le serveur et n'est jamais réaffiché.
 */

import { useEffect, useState, type FormEvent } from 'react'

import { PlugZap, Trash2, Unplug } from 'lucide-react'

import { ActionMenu } from '../../components/ui/ActionMenu'

import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { useToast } from '../../components/ui/ToastProvider'
import {
  checkCoachIaAccount,
  deleteAllConversations,
  deleteCoachIaSettings,
  saveCoachIaSettings,
  saveCoachIaTone,
  addMemory,
  deleteMemory,
  listMemories,
  type CoachIaMemory,
  type CoachIaModel,
  type CoachIaProvider,
  type CoachIaStatus,
} from '../coachIa/coachIaApi'
import { COACH_IA_TONES, type CoachIaTone } from '../coachIa/tones'
import { useCoachIaStatus } from '../coachIa/useCoachIaStatus'
import { CoachIaLogin } from './CoachIaLogin'
import { looksAutofilled, useNoAutofill } from './noAutofill'


const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5'
const PRIMARY = 'inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-semibold text-white transition hover:bg-[var(--oc-accent-solid-hover)] disabled:opacity-50'
const DANGER = 'inline-flex min-h-11 items-center justify-center rounded-full px-4 text-[14px] font-semibold text-[var(--oc-danger)] transition hover:bg-[var(--oc-danger-soft)] disabled:opacity-50'

const PROVIDERS: { id: CoachIaProvider, label: string, description: string, prefix: string }[] = [
  {
    id: 'subscription',
    label: 'Abonnement Claude',
    description: 'Ton abonnement Claude Pro ou Max, sans coût en plus. Les réponses comptent dans tes limites d’usage.',
    prefix: 'sk-ant-oat',
  },
  {
    id: 'api_key',
    label: 'Clé API Anthropic',
    description: 'Payée à l’usage sur ton compte Anthropic (console). Quelques centimes par discussion.',
    prefix: 'sk-ant-api',
  },
]

const MODELS: { id: CoachIaModel, label: string, description: string }[] = [
  { id: 'opus', label: 'Opus', description: 'Le plus fin' },
  { id: 'sonnet', label: 'Sonnet', description: 'Rapide' },
  { id: 'haiku', label: 'Haiku', description: 'Le plus léger' },
]

function providerAvailable(status: CoachIaStatus, provider: CoachIaProvider): boolean {
  return provider === 'subscription' ? status.subscription_available : status.api_key_available
}

export function CoachIaSection() {
  const status = useCoachIaStatus()
  if (status === null) return <p className="text-[14px] text-[var(--oc-muted)]">Chargement…</p>
  if (!status.installed) {
    return (
      <div className={CARD}>
        <p className="text-[15px] font-semibold text-[var(--oc-text)]">CoachIA n’est pas installé</p>
        <p className="mt-1 text-[14px] leading-5 text-[var(--oc-muted)]">
          Ce serveur fonctionne sans IA. L’administrateur peut ajouter CoachIA avec l’option <code>--ia</code> du script d’installation.
        </p>
      </div>
    )
  }
  return <CoachIaSettings status={status} />
}

function CoachIaSettings({ status }: { status: CoachIaStatus }) {
  const { toast } = useToast()
  const [provider, setProvider] = useState<CoachIaProvider>(status.provider ?? (status.subscription_available ? 'subscription' : 'api_key'))
  const [model, setModel] = useState<CoachIaModel>(status.model ?? 'opus')
  const [secret, setSecret] = useState('')
  const [busy, setBusy] = useState<null | 'save' | 'test' | 'unplug' | 'erase'>(null)
  const [confirm, setConfirm] = useState<null | 'unplug' | 'erase'>(null)
  const [error, setError] = useState<string | null>(null)
  const secretField = useNoAutofill(true)

  useEffect(() => {
    if (status.provider) setProvider(status.provider)
    if (status.model) setModel(status.model)
  }, [status.provider, status.model])

  const current = PROVIDERS.find(item => item.id === provider)!
  const keepsSecret = status.configured && status.provider === provider
  const available = providerAvailable(status, provider)

  async function save(event: FormEvent) {
    event.preventDefault()
    const typed = secret.trim()
    if (typed && (looksAutofilled(typed) || !typed.startsWith('sk-ant-'))) {
      setError(`Ce n’est pas ${provider === 'subscription' ? 'un jeton d’abonnement' : 'une clé API'} (le navigateur a peut-être rempli le champ) : il commence par ${current.prefix}.`)
      return
    }
    setError(null)
    setBusy('save')
    try {
      await saveCoachIaSettings({ provider, model, actions_enabled: status.actions_enabled || !status.configured, secret: secret.trim() || undefined })
      setSecret('')
      toast({ type: 'success', title: 'CoachIA est branché', message: 'Touche « Tester » pour vérifier ton compte.' })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Réglage non enregistré.')
    } finally {
      setBusy(null)
    }
  }

  async function test() {
    setError(null)
    setBusy('test')
    try {
      const result = await checkCoachIaAccount()
      if (result.ok) toast({ type: 'success', title: 'Compte vérifié', message: 'CoachIA répond avec ton compte.' })
      else toast({ type: 'error', title: 'Le test a échoué', message: result.message ?? 'Vérifie ton jeton ou ta clé.' })
    } catch (reason) {
      toast({ type: 'error', title: 'Le test a échoué', message: reason instanceof Error ? reason.message : 'Test impossible.' })
    } finally {
      setBusy(null)
    }
  }

  async function unplug() {
    setBusy('unplug')
    try {
      await deleteCoachIaSettings()
      setConfirm(null)
      toast({ type: 'success', title: 'Compte IA débranché', message: 'Ton jeton ou ta clé est effacé du serveur.' })
    } catch (reason) {
      toast({ type: 'error', title: 'Action impossible', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setBusy(null)
    }
  }

  async function erase() {
    setBusy('erase')
    try {
      const deleted = await deleteAllConversations()
      setConfirm(null)
      toast({ type: 'success', title: 'Conversations effacées', message: deleted > 1 ? `${deleted} conversations effacées.` : deleted === 1 ? 'Une conversation effacée.' : 'Il n’y en avait aucune.' })
    } catch (reason) {
      toast({ type: 'error', title: 'Action impossible', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={save} autoComplete="off" className={`${CARD} space-y-4`}>
        <div>
          <p className="text-[15px] font-semibold text-[var(--oc-text)]">Ton compte IA</p>
          <p className="mt-1 text-[14px] leading-5 text-[var(--oc-muted)]">
            {status.configured
              ? `Branché : ${PROVIDERS.find(item => item.id === status.provider)?.label ?? ''}, modèle ${MODELS.find(item => item.id === status.model)?.label ?? ''}.`
              : 'Pas encore branché. CoachIA utilise ton propre compte : personne d’autre ne s’en sert.'}
          </p>
        </div>

        <fieldset className="space-y-2">
          <legend className="pb-1 text-[13px] font-semibold uppercase tracking-[0.06em] text-[var(--oc-muted)]">Mode</legend>
          {PROVIDERS.map(item => {
            const enabled = providerAvailable(status, item.id)
            const selected = provider === item.id
            return (
              <label key={item.id} className={`flex cursor-pointer gap-3 rounded-[12px] border p-3 ${selected ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]' : 'border-[var(--oc-border)]'}`}>
                <input type="radio" name="coach-ia-provider" value={item.id} checked={selected} onChange={() => { setProvider(item.id); setSecret('') }} className="mt-1 h-4 w-4 accent-[var(--oc-accent)]" />
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{item.label}</span>
                  <span className="block text-[13px] leading-5 text-[var(--oc-muted)]">{item.description}</span>
                  {!enabled && <span className="mt-1 block text-[13px] leading-5 text-[var(--oc-warning)]">Pas disponible sur ce serveur : l’administrateur peut l’ajouter avec l’option --ia de la mise à jour.</span>}
                </span>
              </label>
            )
          })}
        </fieldset>

        {provider === 'subscription' && <CoachIaLogin model={model} disabled={!available} connected={keepsSecret} />}

        <div className="space-y-1.5">
          <label htmlFor="coach-ia-secret" className="block text-[14px] font-semibold text-[var(--oc-text)]">
            {provider === 'subscription' ? 'Ou colle un jeton d’abonnement' : 'Clé API'}
          </label>
          <input
            id="coach-ia-secret"
            type="password"
            {...secretField}
            value={secret}
            onChange={event => setSecret(event.target.value)}
            placeholder={keepsSecret ? 'Laisse vide pour garder l’actuel' : `Commence par ${current.prefix}…`}
            className="min-h-11 w-full rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[16px] text-[var(--oc-text)] outline-none placeholder:text-[var(--oc-muted)] focus:border-[var(--oc-accent)]"
          />
          <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
            {provider === 'subscription'
              ? <>Créé sur un ordinateur où Claude Code est installé, avec <code>claude setup-token</code>.</>
              : <>Crée une clé dans la console Anthropic (platform.claude.com), rubrique « API keys », puis colle-la ici.</>}
            {' '}Il est chiffré sur le serveur et n’est jamais réaffiché.
          </p>
        </div>

        <fieldset>
          <legend className="pb-1.5 text-[13px] font-semibold uppercase tracking-[0.06em] text-[var(--oc-muted)]">Modèle</legend>
          <div className="grid grid-cols-3 gap-2">
            {MODELS.map(item => (
              <label key={item.id} className={`flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-[12px] border px-2 py-2 text-center ${model === item.id ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]' : 'border-[var(--oc-border)]'}`}>
                <input type="radio" name="coach-ia-model" value={item.id} checked={model === item.id} onChange={() => setModel(item.id)} className="sr-only" />
                <span className="text-[14px] font-semibold text-[var(--oc-text)]">{item.label}</span>
                <span className="text-[13px] text-[var(--oc-muted)]">{item.description}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {error && <p role="alert" className="text-[14px] text-[var(--oc-danger)]">{error}</p>}

        <div className="flex items-center gap-2">
          <button type="submit" className={PRIMARY} disabled={busy !== null || !available || (!keepsSecret && !secret.trim())}>
            {busy === 'save' ? 'Enregistrement…' : 'Enregistrer'}
          </button>
          {status.configured && (
            <ActionMenu
              ariaLabel="Options du compte IA"
              groups={[
                { items: [{ key: 'test', label: busy === 'test' ? 'Test en cours…' : 'Tester la connexion', description: 'Une petite question à ton compte IA', icon: <PlugZap className="h-4 w-4" aria-hidden="true" />, onSelect: () => void test(), disabled: busy !== null }] },
                { items: [{ key: 'unplug', label: 'Débrancher', description: 'Tes conversations restent', icon: <Unplug className="h-4 w-4 text-[var(--oc-danger)]" aria-hidden="true" />, onSelect: () => setConfirm('unplug'), disabled: busy !== null }] },
              ]}
            />
          )}
        </div>
      </form>

      <div className={CARD}>
        <p className="text-[15px] font-semibold text-[var(--oc-text)]">Ce que CoachIA peut faire</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px] leading-5 text-[var(--oc-muted)]">
          <li>Lire ton profil, ta forme, ton ressenti, tes séances, tes sorties et tes courses pour te répondre.</li>
          <li>Expliquer et conseiller. Ton plan reste celui du coach d’OpenCoach.</li>
          <li>Proposer, si tu le permets ci-dessous, de déplacer, inverser, annuler ou changer une séance des 7 prochains jours, parmi les choix que le coach autorise. Rien ne change tant que tu n’as pas touché « Appliquer ».</li>
          <li>Jamais : toucher au code, aux réglages, aux comptes ou aux données des autres.</li>
        </ul>
      </div>

      {status.configured && status.provider && status.model && (
        <>
          <ToneChooser status={status} />
          <MemoriesCard />
          <ActionsToggle status={status} provider={status.provider} model={status.model} />
        </>
      )}

      <div className={CARD}>
        <p className="text-[15px] font-semibold text-[var(--oc-text)]">Tes conversations</p>
        <p className="mt-1 text-[14px] leading-5 text-[var(--oc-muted)]">Gardées sur ce serveur et dans ses sauvegardes, comme le reste de tes données.</p>
        <button type="button" className={`${DANGER} mt-2 -ml-4`} disabled={busy !== null} onClick={() => setConfirm('erase')}>Effacer mes conversations</button>
      </div>

      <ConfirmDialog open={confirm === 'unplug'} title="Débrancher ton compte IA ?" confirmLabel="Débrancher" tone="danger" busy={busy === 'unplug'} onConfirm={() => void unplug()} onCancel={() => setConfirm(null)}>
        Ton jeton ou ta clé est effacé du serveur. Tes conversations restent.
      </ConfirmDialog>
      <ConfirmDialog open={confirm === 'erase'} title="Effacer toutes tes conversations ?" confirmLabel="Tout effacer" tone="danger" busy={busy === 'erase'} onConfirm={() => void erase()} onCancel={() => setConfirm(null)}>
        Toutes tes conversations avec CoachIA seront effacées pour de bon.
      </ConfirmDialog>
    </div>
  )
}

function ActionsToggle({ status, provider, model }: { status: CoachIaStatus, provider: CoachIaProvider, model: CoachIaModel }) {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)

  async function toggle() {
    setBusy(true)
    try {
      // Même compte, même modèle : seul ce réglage change (le secret est gardé).
      await saveCoachIaSettings({ provider, model, actions_enabled: !status.actions_enabled })
    } catch (reason) {
      toast({ type: 'error', title: 'Réglage non enregistré', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`${CARD} flex items-start justify-between gap-4`}>
      <div className="min-w-0">
        <p id="coach-ia-actions" className="text-[15px] font-semibold text-[var(--oc-text)]">Propositions d’actions</p>
        <p className="mt-1 text-[14px] leading-5 text-[var(--oc-muted)]">
          CoachIA peut te proposer de changer une séance, de lui associer un parcours, de noter ton ressenti du jour ou de créer, modifier ou supprimer un rappel. Chaque proposition s’affiche en carte, et c’est toi qui l’appliques.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={status.actions_enabled}
        aria-labelledby="coach-ia-actions"
        disabled={busy}
        onClick={() => void toggle()}
        className={`oc-tap relative mt-1 inline-flex h-[24px] w-[42px] shrink-0 items-center rounded-full border transition-all duration-200 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--oc-accent)]/20 ${status.actions_enabled ? 'border-[var(--oc-accent)]/30 bg-[var(--oc-accent)]' : 'border-[var(--oc-border)] bg-[var(--oc-surface-muted)]'}`}
      >
        <span className={`inline-block h-[16px] w-[16px] rounded-full bg-white shadow transition-transform duration-200 ${status.actions_enabled ? 'translate-x-[22px]' : 'translate-x-[3px]'}`} />
      </button>
    </div>
  )
}

function ToneChooser({ status }: { status: CoachIaStatus }) {
  const { toast } = useToast()
  const [busy, setBusy] = useState<CoachIaTone | null>(null)
  const current = status.tone ?? 'equilibre'

  async function choose(tone: CoachIaTone) {
    if (tone === current) return
    setBusy(tone)
    try {
      await saveCoachIaTone(tone)
    } catch (reason) {
      toast({ type: 'error', title: 'Ton non enregistré', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className={CARD}>
      <p id="coach-ia-tone" className="text-[15px] font-semibold text-[var(--oc-text)]">Ton du coach</p>
      <p className="mt-1 text-[14px] leading-5 text-[var(--oc-muted)]">
        La façon dont CoachIA te parle. Les conseils et la prudence restent les mêmes : seul le ton change. Tu peux aussi le changer dans la discussion.
      </p>
      <div role="radiogroup" aria-labelledby="coach-ia-tone" className="mt-3 grid gap-2 sm:grid-cols-2">
        {COACH_IA_TONES.map(tone => {
          const active = tone.id === current
          return (
            <button
              key={tone.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={busy !== null}
              onClick={() => void choose(tone.id)}
              className={`rounded-[12px] border px-3 py-2.5 text-left transition disabled:opacity-60 ${active ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]' : 'border-[var(--oc-border)] bg-[var(--oc-surface)] hover:border-[var(--oc-border-strong)]'}`}
            >
              <span className={`block text-[14px] font-semibold ${active ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-text)]'}`}>{tone.label}</span>
              <span className="mt-0.5 block text-[13px] leading-5 text-[var(--oc-text-secondary)]">{tone.hint}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function MemoriesCard() {
  const { toast } = useToast()
  const [items, setItems] = useState<CoachIaMemory[] | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    listMemories().then(list => { if (alive) setItems(list) }).catch(() => { if (alive) setItems([]) })
    return () => { alive = false }
  }, [])

  async function add(event: FormEvent) {
    event.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    try {
      const saved = await addMemory(text)
      setItems(current => (current?.some(item => item.id === saved.id) ? current : [...(current ?? []), saved]))
      setText('')
    } catch (reason) {
      toast({ type: 'error', title: 'Note non enregistrée', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setBusy(false)
    }
  }

  async function remove(item: CoachIaMemory) {
    try {
      await deleteMemory(item.id)
      setItems(current => current?.filter(other => other.id !== item.id) ?? null)
    } catch (reason) {
      toast({ type: 'error', title: 'Note non effacée', message: reason instanceof Error ? reason.message : undefined })
    }
  }

  return (
    <div className={CARD}>
      <p className="text-[15px] font-semibold text-[var(--oc-text)]">Ce que CoachIA retient</p>
      <p className="mt-1 text-[14px] leading-5 text-[var(--oc-muted)]">
        CoachIA les relit à chaque conversation. Il te propose une carte « Retenir » quand tu lui demandes de se souvenir de quelque chose ; rien n’est gardé sans ton accord.
      </p>
      {items === null && <p className="mt-3 text-[14px] text-[var(--oc-muted)]">Chargement…</p>}
      {items?.length === 0 && <p className="mt-3 text-[14px] text-[var(--oc-muted)]">Aucune note pour l’instant.</p>}
      {items && items.length > 0 && (
        <ul className="mt-3 divide-y divide-[var(--oc-border)] rounded-[12px] border border-[var(--oc-border)]">
          {items.map(item => (
            <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pl-3">
              <span className="py-2.5 text-[14px] leading-5 text-[var(--oc-text)]">{item.text}</span>
              <button type="button" onClick={() => void remove(item)} aria-label={`Effacer « ${item.text} »`} className="flex h-11 w-11 items-center justify-center text-[var(--oc-muted)] hover:text-[var(--oc-danger)]">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="mt-3 flex gap-2">
        <label className="sr-only" htmlFor="coach-ia-memory">Nouvelle note pour CoachIA</label>
        <input
          id="coach-ia-memory"
          value={text}
          maxLength={160}
          onChange={event => setText(event.target.value)}
          placeholder="Ex. : genou gauche sensible en descente"
          className="min-h-11 min-w-0 flex-1 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[15px] text-[var(--oc-text)] outline-none placeholder:text-[var(--oc-muted)] focus:border-[var(--oc-accent)]"
        />
        <button type="submit" disabled={busy || !text.trim()} className="min-h-11 shrink-0 rounded-full bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white disabled:opacity-50">
          Ajouter
        </button>
      </form>
    </div>
  )
}
