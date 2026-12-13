/**
 * Administration → Comptes : l'administrateur crée des comptes, les modifie,
 * les désactive ou les réactive, définit un nouveau PIN en cas d'oubli
 * nomme ou retire d'autres administrateurs,
 * et supprime un compte (avec toutes ses données, après confirmation).
 */

import { useCallback, useEffect, useState } from 'react'

import { CircleAlert, KeyRound, Pencil, ShieldCheck, Trash2, UserPlus } from 'lucide-react'

import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PagePanel } from '../../components/ui/DetailPanel'

import {
  createAccount,
  deleteAccount,
  fetchAccounts,
  updateAccount,
  resetAccountPin,
  setAccountActive,
  setAccountAdmin,
  type AccountIdentity,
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
          seul un administrateur peut créer un compte.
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
              <AccountRow key={account.id} account={account} busy={busy} error={error} run={run} />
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
  error,
  run,
}: {
  account: AdminAccount
  busy: boolean
  error: string | null
  run: (action: () => Promise<string>) => void
}) {
  const [pinOpen, setPinOpen] = useState(false)
  const [pin, setPin] = useState('')
  const [editOpen, setEditOpen] = useState(false)
  const [confirm, setConfirm] = useState<'admin' | 'deactivate' | 'delete' | null>(null)
  const [typed, setTyped] = useState('')
  const name = displayName(account)
  const closeConfirm = () => {
    setConfirm(null)
    setTyped('')
  }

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
              onClick={() => setEditOpen(true)}
            >
              <Pencil className="h-3.5 w-3.5" />
              Modifier
            </button>
            <button
              type="button"
              className={SECONDARY}
              disabled={busy}
              onClick={() => setPinOpen(true)}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Nouveau PIN
            </button>
            <button
              type="button"
              className={SECONDARY}
              disabled={busy}
              onClick={() => {
                if (account.active) {
                  setConfirm('deactivate')
                } else {
                  run(async () => {
                    await setAccountActive(account.id, true)
                    return `Compte de ${name} réactivé.`
                  })
                }
              }}
            >
              {account.active ? 'Désactiver' : 'Réactiver'}
            </button>
            {(account.is_admin || account.active) && (
              <button
                type="button"
                className={SECONDARY}
                disabled={busy}
                onClick={() => setConfirm('admin')}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {account.is_admin ? 'Retirer admin' : 'Nommer admin'}
              </button>
            )}
            {!account.is_admin && (
              <button
                type="button"
                className={`${SECONDARY} text-[var(--oc-danger)]`}
                disabled={busy}
                onClick={() => setConfirm('delete')}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Supprimer
              </button>
            )}
          </div>
        )}
      </div>
      {editOpen && (
        <PagePanel eyebrow="Comptes" title="Modifier le compte" onClose={() => setEditOpen(false)}>
        {error && <p role="alert" className="mb-3 text-[14px] text-[var(--oc-danger)]">{error}</p>}
        <EditAccountForm
          account={account}
          busy={busy}
          onSave={identity => run(async () => {
            await updateAccount(account.id, identity)
            setEditOpen(false)
            return `Compte de ${identity.first_name} ${identity.last_name} modifié.`
          })}
        />
        </PagePanel>
      )}
      <ConfirmDialog
        open={confirm === 'admin'}
        title={account.is_admin ? `Retirer le droit administrateur à ${name} ?` : `Nommer ${name} administrateur ?`}
        confirmLabel={account.is_admin ? 'Retirer' : 'Nommer'}
        busy={busy}
        onCancel={closeConfirm}
        onConfirm={() => {
          closeConfirm()
          run(async () => {
            await setAccountAdmin(account.id, !account.is_admin)
            return account.is_admin
              ? `${name} n’est plus administrateur.`
              : `${name} est maintenant administrateur.`
          })
        }}
      >
        <p>
          {account.is_admin
            ? 'La page Administration et les notifications de l’instance ne lui seront plus accessibles. Son compte et ses données ne changent pas.'
            : 'Cette personne pourra gérer tous les comptes (le tien aussi), les e-mails et les sauvegardes, qui contiennent les données de tout le monde.'}
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'deactivate'}
        title={`Désactiver le compte de ${name} ?`}
        confirmLabel="Désactiver"
        busy={busy}
        onCancel={closeConfirm}
        onConfirm={() => {
          closeConfirm()
          run(async () => {
            await setAccountActive(account.id, false)
            return `Compte de ${name} désactivé.`
          })
        }}
      >
        <p>Ses sessions seront fermées et il ne pourra plus se connecter. Ses données sont conservées : tu pourras le réactiver.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'delete'}
        title={`Supprimer le compte de ${name} ?`}
        confirmLabel="Supprimer définitivement"
        tone="danger"
        busy={busy}
        confirmDisabled={typed.trim().toLowerCase() !== (account.username ?? '').toLowerCase()}
        onCancel={closeConfirm}
        onConfirm={() => {
          closeConfirm()
          run(async () => {
            await deleteAccount(account.id)
            return `Compte de ${name} supprimé avec toutes ses données.`
          })
        }}
      >
        <p>
          Profil, sorties, plan, courses, matériel, notifications et connexions COROS ou Intervals sont effacés.
          <strong className="font-semibold text-[var(--oc-text)]"> C’est irréversible.</strong> Pour seulement bloquer l’accès, désactive le compte.
        </p>
        <label className="block text-[13px] font-medium text-[var(--oc-muted)]">
          Tape l’identifiant « {account.username} » pour confirmer
          <input className={FIELD} value={typed} onChange={event => setTyped(event.target.value)} autoComplete="off" />
        </label>
      </ConfirmDialog>
      {pinOpen && (
        <PagePanel eyebrow={name} title="Nouveau PIN" onClose={() => setPinOpen(false)}>
        {error && <p role="alert" className="mb-3 text-[14px] text-[var(--oc-danger)]">{error}</p>}
        <form
          className="flex flex-wrap items-end gap-2"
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
        </PagePanel>
      )}
    </li>
  )
}


function EditAccountForm({
  account,
  busy,
  onSave,
}: {
  account: AdminAccount
  busy: boolean
  onSave: (identity: AccountIdentity) => void
}) {
  const [form, setForm] = useState<AccountIdentity>({
    first_name: account.first_name ?? '',
    last_name: account.last_name ?? '',
    email: account.email,
    username: account.username ?? '',
  })
  const update = (key: keyof AccountIdentity) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm(current => ({ ...current, [key]: key === 'username' ? event.target.value.replace(/[^A-Za-z0-9]/g, '') : event.target.value }))

  return (
    <form
      aria-label={`Modifier le compte de ${displayName(account)}`}
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={event => {
        event.preventDefault()
        onSave(form)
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
        Identifiant de connexion
        <input className={FIELD} value={form.username} onChange={update('username')} minLength={3} maxLength={32} required />
      </label>
      <div className="sm:col-span-2">
        <button type="submit" className={PRIMARY} disabled={busy}>Enregistrer</button>
      </div>
    </form>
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
