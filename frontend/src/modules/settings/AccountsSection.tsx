/**
 * Réglages → Comptes : l'administrateur crée des comptes, les désactive
 * ou les réactive, et définit un nouveau PIN en cas d'oubli.
 */

import { useCallback, useEffect, useState } from 'react'

import { CircleAlert, KeyRound, UserPlus } from 'lucide-react'

import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'

import {
  createAccount,
  fetchAccounts,
  resetAccountPin,
  setAccountActive,
  type AdminAccount,
} from './AccountsSection/accountsApi'


const PRIMARY = 'inline-flex items-center justify-center gap-2 rounded-full bg-[var(--oc-accent)] px-4 py-2 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50'
const SECONDARY = 'inline-flex items-center justify-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50'
const FIELD = 'mt-1 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2 text-[14px] text-[var(--oc-text)]'
const CARD = 'rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4'


function displayName(account: AdminAccount): string {
  const name = [account.first_name, account.last_name].filter(Boolean).join(' ')
  return name || account.username || account.email
}


function formatDate(value: string | null): string {
  if (!value) return 'jamais'
  return new Date(value.endsWith('Z') ? value : `${value}Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}


export function AccountsSection() {
  const [accounts, setAccounts] = useState<AdminAccount[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setAccounts(await fetchAccounts())
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Comptes indisponibles.')
    }
  }, [])

  useEffect(() => {
    // Chargement initial de la liste.
    void load()
  }, [load])

  async function run(action: () => Promise<string>) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      setNotice(await action())
      await load()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Action impossible pour le moment.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <section className={CARD}>
        <p className="text-[13px] leading-[1.5] text-[var(--oc-muted)]">
          Chaque compte a son propre profil, son plan et ses données. Les inscriptions publiques sont fermées :
          toi seul peux créer un compte.
        </p>

        {error && (
          <p role="alert" className="mt-3 flex items-start gap-2 rounded-[10px] bg-[var(--oc-danger-soft)] px-3 py-2 text-[13px] text-[var(--oc-danger)]">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-3 rounded-[10px] bg-[var(--oc-accent-soft)] px-3 py-2 text-[13px] text-[var(--oc-text)]">
            {notice}
          </p>
        )}

        {accounts === null && !error && <div className="mt-4"><LoadingBar /></div>}

        {accounts && (
          <ul className="mt-4 divide-y divide-[var(--oc-border)] rounded-[12px] border border-[var(--oc-border)]">
            {accounts.map(account => (
              <AccountRow key={account.id} account={account} busy={busy} run={run} />
            ))}
          </ul>
        )}
      </section>

      <CreateAccountCard busy={busy} run={run} />
    </div>
  )
}


function AccountRow({
  account,
  busy,
  run,
}: {
  account: AdminAccount
  busy: boolean
  run: (action: () => Promise<string>) => void
}) {
  const [pinOpen, setPinOpen] = useState(false)
  const [pin, setPin] = useState('')

  return (
    <li className="px-3.5 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold text-[var(--oc-text)]">
            <span className={account.active ? '' : 'text-[var(--oc-muted)] line-through'}>{displayName(account)}</span>
            {account.is_admin && <Badge>Admin</Badge>}
            {account.is_self && <Badge>Toi</Badge>}
            {!account.active && <Badge tone="warning">Désactivé</Badge>}
          </p>
          <p className="text-[13px] text-[var(--oc-muted)]">
            Identifiant {account.username ?? '—'} · {account.email}
          </p>
          <p className="text-[13px] text-[var(--oc-muted)]">
            Créé le {formatDate(account.created_at)} · dernière connexion : {formatDate(account.last_login_at)}
          </p>
        </div>
        {!account.is_self && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={SECONDARY}
              disabled={busy}
              onClick={() => setPinOpen(value => !value)}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Nouveau PIN
            </button>
            <button
              type="button"
              className={SECONDARY}
              disabled={busy}
              onClick={() => {
                const name = displayName(account)
                if (!account.active || window.confirm(`Désactiver le compte de ${name} ? Ses sessions seront fermées ; ses données sont conservées.`)) {
                  run(async () => {
                    await setAccountActive(account.id, !account.active)
                    return account.active ? `Compte de ${name} désactivé.` : `Compte de ${name} réactivé.`
                  })
                }
              }}
            >
              {account.active ? 'Désactiver' : 'Réactiver'}
            </button>
          </div>
        )}
      </div>
      {pinOpen && (
        <form
          className="mt-2 flex flex-wrap items-end gap-2"
          onSubmit={event => {
            event.preventDefault()
            run(async () => {
              await resetAccountPin(account.id, pin)
              setPin('')
              setPinOpen(false)
              return `Nouveau PIN enregistré pour ${displayName(account)}. Transmets-le lui de vive voix.`
            })
          }}
        >
          <label className="text-[13px] font-medium text-[var(--oc-muted)]">
            PIN à 6 chiffres
            <input
              className={`${FIELD} w-[140px] tracking-[0.3em]`}
              inputMode="numeric"
              autoComplete="off"
              pattern="\d{6}"
              maxLength={6}
              value={pin}
              onChange={event => setPin(event.target.value.replace(/\D/g, ''))}
              required
            />
          </label>
          <button type="submit" className={PRIMARY} disabled={busy || pin.length !== 6}>Enregistrer</button>
        </form>
      )}
    </li>
  )
}


function CreateAccountCard({
  busy,
  run,
}: {
  busy: boolean
  run: (action: () => Promise<string>) => void
}) {
  const empty = { first_name: '', last_name: '', email: '', pin: '' }
  const [form, setForm] = useState(empty)
  const update = (key: keyof typeof empty) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm(current => ({ ...current, [key]: key === 'pin' ? event.target.value.replace(/\D/g, '') : event.target.value }))

  return (
    <section className={CARD}>
      <h3 className="flex items-center gap-2 text-[15px] font-bold text-[var(--oc-text)]">
        <UserPlus className="h-4 w-4 text-[var(--oc-accent)]" />
        Créer un compte
      </h3>
      <form
        className="mt-3 grid gap-3 sm:grid-cols-2"
        onSubmit={event => {
          event.preventDefault()
          run(async () => {
            const created = await createAccount(form)
            setForm(empty)
            return `Compte créé. Identifiant de connexion : ${created.username}. Un e-mail de bienvenue est envoyé à ${created.email} si l'envoi est configuré.`
          })
        }}
      >
        <label className="text-[13px] font-medium text-[var(--oc-muted)]">
          Prénom
          <input className={FIELD} value={form.first_name} onChange={update('first_name')} maxLength={100} required />
        </label>
        <label className="text-[13px] font-medium text-[var(--oc-muted)]">
          Nom
          <input className={FIELD} value={form.last_name} onChange={update('last_name')} maxLength={100} required />
        </label>
        <label className="text-[13px] font-medium text-[var(--oc-muted)]">
          E-mail
          <input className={FIELD} type="email" value={form.email} onChange={update('email')} maxLength={320} required />
        </label>
        <label className="text-[13px] font-medium text-[var(--oc-muted)]">
          PIN provisoire (6 chiffres)
          <input
            className={`${FIELD} tracking-[0.3em]`}
            inputMode="numeric"
            autoComplete="off"
            pattern="\d{6}"
            maxLength={6}
            value={form.pin}
            onChange={update('pin')}
            required
          />
        </label>
        <p className="text-[13px] text-[var(--oc-muted)] sm:col-span-2">
          La personne pourra changer son PIN depuis son profil après la première connexion.
        </p>
        <div className="sm:col-span-2">
          <button type="submit" className={PRIMARY} disabled={busy || form.pin.length !== 6}>
            Créer le compte
          </button>
        </div>
      </form>
    </section>
  )
}


function Badge({ children, tone = 'accent' }: { children: React.ReactNode, tone?: 'accent' | 'warning' }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[13px] font-semibold ${
        tone === 'warning'
          ? 'bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]'
          : 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'
      }`}
    >
      {children}
    </span>
  )
}
