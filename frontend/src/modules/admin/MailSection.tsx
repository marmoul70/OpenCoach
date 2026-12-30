/**
 * Administration → E-mail : serveur d'envoi (SMTP) enregistré en base et
 * e-mail de test. Le mot de passe est chiffré et n'est jamais réaffiché.
 */

import { CircleAlert, Send } from 'lucide-react'
import { useEffect, useState } from 'react'


import {
  fetchMailSettings,
  saveMailSettings,
  sendTestMail,
  type MailSecurity,
  type MailSettings,
} from './mailApi'
import { SkeletonCard } from '../../components/feedback/Skeletons'


const PRIMARY = 'inline-flex items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-4 py-2 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50'
const SECONDARY = 'inline-flex items-center justify-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-2 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50'
const FIELD = 'mt-1 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2 text-[14px] text-[var(--oc-text)]'
const LABEL = 'block text-[13px] font-medium text-[var(--oc-muted)]'
const CARD = 'rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4'

const SECURITY: { value: MailSecurity, label: string, port: string }[] = [
  { value: 'starttls', label: 'STARTTLS (port 587)', port: '587' },
  { value: 'ssl', label: 'SSL/TLS (port 465)', port: '465' },
  { value: 'none', label: 'Aucune (réseau local seulement)', port: '25' },
]
const USUAL_PORTS = SECURITY.map(item => item.port)


interface MailForm {
  host: string
  port: string
  security: MailSecurity
  username: string
  password: string
  from_email: string
  from_name: string
}


function formFrom(settings: MailSettings): MailForm {
  return {
    host: settings.host,
    port: String(settings.port),
    security: settings.security,
    username: settings.username,
    password: '',
    from_email: settings.from_email,
    from_name: settings.from_name,
  }
}


type Feedback = { tone: 'ok' | 'error', text: string } | null


export function MailSection() {
  const [settings, setSettings] = useState<MailSettings | null>(null)
  const [form, setForm] = useState<MailForm | null>(null)
  const [recipient, setRecipient] = useState('')
  const [busy, setBusy] = useState<'save' | 'test' | null>(null)
  const [saved, setSaved] = useState<Feedback>(null)
  const [tested, setTested] = useState<Feedback>(null)

  useEffect(() => {
    let active = true
    fetchMailSettings()
      .then(result => {
        if (!active) return
        setSettings(result)
        setForm(formFrom(result))
        setRecipient(result.admin_email)
      })
      .catch(reason => { if (active) setSaved(failure(reason)) })
    return () => { active = false }
  }, [])

  if (!settings || !form) {
    return saved ? <Message feedback={saved} /> : <SkeletonCard lines={4} />
  }

  const dirty = JSON.stringify(form) !== JSON.stringify(formFrom(settings))
  const sameServer = form.host.trim() === settings.host && form.username.trim() === settings.username
  const passwordKnown = settings.password_set && sameServer
  const update = (key: keyof MailForm) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: key === 'port' ? event.target.value.replace(/\D/g, '') : event.target.value })

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!form) return
    setBusy('save')
    setSaved(null)
    setTested(null)
    try {
      const result = await saveMailSettings({ ...form, port: Number(form.port) })
      setSettings(result)
      setForm(formFrom(result))
      setSaved({ tone: 'ok', text: 'Serveur d’e-mails enregistré. Envoie un e-mail de test pour le vérifier.' })
    } catch (reason) {
      setSaved(failure(reason))
    } finally {
      setBusy(null)
    }
  }

  async function test(event: React.FormEvent) {
    event.preventDefault()
    setBusy('test')
    setTested(null)
    try {
      const { message } = await sendTestMail(recipient.trim())
      setTested({ tone: 'ok', text: `${message} Regarde aussi les indésirables.` })
    } catch (reason) {
      setTested(failure(reason))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-3">
      <form className={CARD} aria-label="Serveur d’e-mails" onSubmit={event => void save(event)}>
        <p className="text-[13px] leading-[1.5] text-[var(--oc-muted)]">
          Utilisé pour l’e-mail de bienvenue d’un nouveau compte. Le mot de passe est chiffré et n’est jamais réaffiché.
        </p>
        {settings.source === null && (
          <p className="mt-2 text-[13px] font-semibold text-[var(--oc-text)]">Aucun serveur configuré : aucun e-mail n’est envoyé.</p>
        )}
        {settings.source === 'environment' && (
          <p className="mt-2 text-[13px] font-semibold text-[var(--oc-text)]">
            Réglages lus dans le fichier .env : enregistre-les ici pour ne plus en dépendre.
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className={LABEL}>
            Serveur SMTP
            <input className={FIELD} value={form.host} onChange={update('host')} placeholder="smtp.exemple.fr" maxLength={255} autoComplete="off" autoCapitalize="none" spellCheck={false} required />
          </label>
          <div className="grid grid-cols-[1fr_92px] gap-3">
            <label className={LABEL}>
              Sécurité
              <select
                className={FIELD}
                value={form.security}
                onChange={event => {
                  const option = SECURITY.find(item => item.value === event.target.value) ?? SECURITY[0]
                  // Le port suit le mode, sauf s'il a été personnalisé.
                  const port = !form.port || USUAL_PORTS.includes(form.port) ? option.port : form.port
                  setForm({ ...form, security: option.value, port })
                }}
              >
                {SECURITY.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className={LABEL}>
              Port
              <input className={FIELD} inputMode="numeric" value={form.port} onChange={update('port')} maxLength={5} required />
            </label>
          </div>
          <label className={LABEL}>
            Identifiant
            <input className={FIELD} value={form.username} onChange={update('username')} maxLength={320} autoComplete="off" autoCapitalize="none" spellCheck={false} />
          </label>
          <label className={LABEL}>
            Mot de passe ou clé SMTP
            <input
              className={FIELD}
              type="password"
              value={form.password}
              onChange={update('password')}
              placeholder={passwordKnown ? 'Enregistré : laisser vide pour le garder' : ''}
              maxLength={500}
              autoComplete="new-password"
              required={form.username.trim() !== '' && !passwordKnown}
            />
          </label>
          <label className={LABEL}>
            Adresse d’expéditeur
            <input className={FIELD} type="email" value={form.from_email} onChange={update('from_email')} maxLength={320} required />
          </label>
          <label className={LABEL}>
            Nom d’expéditeur
            <input className={FIELD} value={form.from_name} onChange={update('from_name')} placeholder="OpenCoach" maxLength={100} />
          </label>
        </div>

        <Message feedback={saved} />
        <button type="submit" className={`mt-4 ${PRIMARY}`} disabled={busy !== null}>
          {busy === 'save' ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </form>

      <form className={CARD} aria-label="E-mail de test" onSubmit={event => void test(event)}>
        <h3 className="text-[15px] font-bold text-[var(--oc-text)]">E-mail de test</h3>
        <p className="mt-1 text-[13px] text-[var(--oc-muted)]">
          {dirty ? 'Enregistre d’abord tes modifications : le test utilise le serveur enregistré.' : 'Envoyé tout de suite avec le serveur enregistré.'}
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className={`${LABEL} min-w-[220px] flex-1`}>
            Destinataire
            <input className={FIELD} type="email" value={recipient} onChange={event => setRecipient(event.target.value)} maxLength={320} required />
          </label>
          <button type="submit" className={SECONDARY} disabled={busy !== null || dirty || settings.source === null}>
            <Send className="h-4 w-4" aria-hidden="true" />
            {busy === 'test' ? 'Envoi…' : 'Envoyer un test'}
          </button>
        </div>
        <Message feedback={tested} />
      </form>
    </div>
  )
}


function failure(reason: unknown): Feedback {
  return { tone: 'error', text: reason instanceof Error ? reason.message : 'Action impossible pour le moment.' }
}


function Message({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null
  if (feedback.tone === 'ok') {
    return (
      <p role="status" className="mt-3 rounded-[10px] bg-[var(--oc-accent-soft)] px-3 py-2 text-[13px] text-[var(--oc-text)]">
        {feedback.text}
      </p>
    )
  }
  return (
    <p role="alert" className="mt-3 flex items-start gap-2 rounded-[10px] bg-[var(--oc-danger-soft)] px-3 py-2 text-[13px] text-[var(--oc-danger)]">
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      {feedback.text}
    </p>
  )
}
