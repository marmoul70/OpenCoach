/**
 * Formulaires du profil perso, chacun dans un panneau latéral :
 * identité (photo comprise), e-mail et code PIN.
 */

import { Camera, Lock, Trash2 } from 'lucide-react'
import { useState, type ChangeEvent } from 'react'

import { updateAthleteProfile, type AthleteProfile } from '../../../core/profile'
import { changePin, updateAccountEmail } from '../../auth/api'
import { Field, INPUT } from '../../races/formStyles'
import { PanelForm } from '../PanelForm'

import { GENDERS, readAvatarFile, type Gender } from './identity'
import { Avatar } from './Avatar'
import { ErrorText } from '../../../components/ui/ErrorText'

const EYEBROW = 'Profil perso'

export function IdentityPanel({ profile, onClose }: { profile: AthleteProfile, onClose: () => void }) {
  const identity = profile.identity
  const [firstName, setFirstName] = useState(identity.firstName)
  const [lastName, setLastName] = useState(identity.lastName)
  const [birthDate, setBirthDate] = useState(identity.birthDate)
  const [gender, setGender] = useState<Gender>(identity.gender ?? 'unspecified')
  const [avatar, setAvatar] = useState(identity.avatar ?? '')
  const [avatarError, setAvatarError] = useState<string | null>(null)

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      setAvatar(await readAvatarFile(file))
      setAvatarError(null)
    } catch (reason) {
      setAvatarError(reason instanceof Error ? reason.message : 'Impossible de lire l’image.')
    }
  }

  const save = () => updateAthleteProfile(current => ({
    ...current,
    identity: { ...current.identity, firstName: firstName.trim(), lastName: lastName.trim(), birthDate, gender, avatar: avatar || undefined },
  })).then(() => undefined)

  return (
    <PanelForm title="Toi" eyebrow={EYEBROW} onClose={onClose} onSave={save}>
      <div className="flex items-center gap-4">
        <Avatar firstName={firstName} lastName={lastName} avatar={avatar} size={64} />
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--oc-accent-soft)] px-4 text-[14px] font-semibold text-[var(--oc-accent)]">
            <Camera className="h-4 w-4" aria-hidden="true" /> {avatar ? 'Changer la photo' : 'Ajouter une photo'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={event => { void pick(event) }} />
          </label>
          {avatar && (
            <button type="button" onClick={() => setAvatar('')} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-[var(--oc-muted)] hover:text-[var(--oc-text)]">
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Retirer
            </button>
          )}
        </div>
      </div>
      <p className="text-[13px] text-[var(--oc-muted)]">JPG, PNG ou WebP, 2 Mo au plus.</p>
      {avatarError && <ErrorText>{avatarError}</ErrorText>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Prénom"><input className={INPUT} value={firstName} aria-label="Prénom" autoComplete="given-name" onChange={event => setFirstName(event.target.value)} /></Field>
        <Field label="Nom"><input className={INPUT} value={lastName} aria-label="Nom" autoComplete="family-name" onChange={event => setLastName(event.target.value)} /></Field>
        <Field label="Date de naissance">
          <input type="date" className={INPUT} value={birthDate} aria-label="Date de naissance" onChange={event => setBirthDate(event.target.value)} />
        </Field>
        <Field label="Sexe">
          <select className={INPUT} value={gender} aria-label="Sexe" onChange={event => setGender(event.target.value as Gender)}>
            {GENDERS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
      </div>
      <p className="text-[13px] text-[var(--oc-muted)]">Ta date de naissance sert à te souhaiter ton anniversaire.</p>
    </PanelForm>
  )
}

export function EmailPanel({ email, onClose, onSaved }: { email: string, onClose: () => void, onSaved: (email: string) => void }) {
  const [draft, setDraft] = useState(email)
  const save = async () => {
    const value = draft.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Error('Adresse e-mail invalide.')
    const account = await updateAccountEmail(value)
    onSaved(account.email)
  }
  return (
    <PanelForm title="Ton e-mail" eyebrow={EYEBROW} saved="Adresse e-mail enregistrée" onClose={onClose} onSave={save} hint="Il sert aux e-mails d’OpenCoach, comme le souvenir de ton année. Tu te connectes toujours avec ton identifiant.">
      <Field label="Adresse e-mail">
        <input type="email" className={INPUT} value={draft} aria-label="Adresse e-mail" autoComplete="email" onChange={event => setDraft(event.target.value)} />
      </Field>
    </PanelForm>
  )
}

const pinOnly = (value: string) => value.replace(/\D/g, '').slice(0, 6)

export function PinInput({ label, value, onChange, autoComplete }: { label: string, value: string, onChange: (value: string) => void, autoComplete: string }) {
  return (
    <Field label={label}>
      <input type="password" inputMode="numeric" pattern="[0-9]*" maxLength={6} className={`${INPUT} tracking-[0.3em]`} value={value} aria-label={label} autoComplete={autoComplete} onChange={event => onChange(pinOnly(event.target.value))} />
    </Field>
  )
}

export function PinPanel({ username, onClose }: { username: string, onClose: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const save = async () => {
    if (current.length !== 6 || next.length !== 6 || confirm.length !== 6) throw new Error('Les codes PIN font 6 chiffres.')
    if (next !== confirm) throw new Error('Les deux nouveaux codes PIN ne correspondent pas.')
    if (current === next) throw new Error('Choisis un nouveau PIN différent de l’actuel.')
    await changePin(current, next)
  }
  return (
    <PanelForm title="Ton code PIN" eyebrow={EYEBROW} saved="Code PIN modifié" saveLabel="Changer le PIN" onClose={onClose} onSave={save} hint="Six chiffres. Les autres appareils devront se reconnecter avec le nouveau.">
      {/* Identifiant en lecture seule : aide les gestionnaires de mots de passe. */}
      <Field label="Identifiant de connexion">
        <span className="relative block">
          <input className={`${INPUT} pr-32 text-[var(--oc-muted)]`} value={username} readOnly aria-label="Identifiant de connexion" autoComplete="username" />
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center gap-1 text-[13px] text-[var(--oc-muted)]"><Lock className="h-3.5 w-3.5" />Non modifiable</span>
        </span>
      </Field>
      <PinInput label="Code PIN actuel" value={current} onChange={setCurrent} autoComplete="current-password" />
      <div className="grid grid-cols-2 gap-3">
        <PinInput label="Nouveau PIN" value={next} onChange={setNext} autoComplete="new-password" />
        <PinInput label="Confirmer" value={confirm} onChange={setConfirm} autoComplete="new-password" />
      </div>
    </PanelForm>
  )
}
