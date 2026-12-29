import {
  ArrowLeft,
  AtSign,
  LockKeyhole,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react'

import type { ReactNode } from 'react'
import { CONSENT_TEXT, ConsentLinks } from '../legal/TermsGate'

import {
  useMemo,
  useState,
  type FormEvent,
} from 'react'

import {
  registerAccount,
} from './api'


export interface InvitationInfo {
  token: string
  email: string
  firstName: string
  lastName: string
}

interface CreateAccountPageProps {
  onBackToLogin: () => void
  /** Compte créé depuis un lien d'invitation : adresse imposée. */
  invitation?: InvitationInfo
}


function normalizePart(
  value: string,
): string {
  return value
    .normalize('NFD')
    .replace(
      /[\u0300-\u036f]/g,
      '',
    )
    .replace(
      /[^a-zA-Z]/g,
      '',
    )
    .toLowerCase()
}


function sanitizePin(
  value: string,
): string {
  return value
    .replace(
      /\D/g,
      '',
    )
    .slice(
      0,
      6,
    )
}


export function CreateAccountPage({
  onBackToLogin,
  invitation,
}: CreateAccountPageProps) {
  const [firstName, setFirstName] =
    useState(invitation?.firstName ?? '')

  const [lastName, setLastName] =
    useState(invitation?.lastName ?? '')

  const [email, setEmail] =
    useState(invitation?.email ?? '')

  const [pin, setPin] =
    useState('')

  const [consent, setConsent] = useState(false)

  const [
    confirmPin,
    setConfirmPin,
  ] = useState('')

  const [
    error,
    setError,
  ] = useState<string | null>(
    null,
  )

  const [
    loading,
    setLoading,
  ] = useState(false)

  const [
    createdUsername,
    setCreatedUsername,
  ] = useState<string | null>(
    null,
  )


  const identifier =
    useMemo(
      () => {
        const first =
          normalizePart(
            firstName,
          )

        const last =
          normalizePart(
            lastName,
          )

        if (
          !first
          || !last
        ) {
          return '---•••'
        }

        return (
          last.slice(0, 2)
          + first.slice(0, 1)
          + '•••'
        )
      },
      [
        firstName,
        lastName,
      ],
    )


  function handleSubmit(
    event: FormEvent,
  ) {
    event.preventDefault()

    setError(null)

    if (
      !firstName.trim()
      || !lastName.trim()
    ) {
      setError(
        'Prénom et nom obligatoires.',
      )

      return
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        email.trim(),
      )
    ) {
      setError(
        'Adresse e-mail invalide.',
      )

      return
    }

    if (
      !/^\d{6}$/.test(pin)
    ) {
      setError(
        'Le PIN doit contenir 6 chiffres.',
      )

      return
    }

    if (
      pin !== confirmPin
    ) {
      setError(
        'Les deux codes PIN sont différents.',
      )

      return
    }

    if (!consent) {
      setError('Coche la case pour accepter les conditions et la confidentialité.')
      return
    }

    setLoading(
      true,
    )

    void registerAccount({
      first_name:
        firstName.trim(),
      last_name:
        lastName.trim(),
      email:
        email.trim(),
      pin,
      accept_terms: true,
      ...(invitation ? { invitation_token: invitation.token } : {}),
    })
      .then((result) => {
        setCreatedUsername(
          result.username,
        )
      })
      .catch((reason) => {
        setError(
          reason instanceof Error
            ? reason.message
            : (
                'Impossible de créer '
                + 'le compte.'
              ),
        )
      })
      .finally(() => {
        setLoading(
          false,
        )
      })
  }


  return (
    <main
      className="
        pwa-safe-screen
        relative
        flex
        min-h-[100dvh]
        items-center
        justify-center
        bg-[var(--oc-page)]
        px-4
        py-8
       
      "
    >
      <div
        className="
          w-full
          max-w-[430px]
        "
      >
        <button
          type="button"
          onClick={
            onBackToLogin
          }
          className="
            mb-3
            inline-flex
            items-center
            gap-1.5
            text-[13px]
            font-semibold
            text-[var(--oc-muted)]
            hover:text-[var(--oc-text-secondary)]
           
          "
        >
          <ArrowLeft
            className="h-3.5 w-3.5"
          />

          Retour
        </button>


        <div
          className="
            mb-4
            text-center
          "
        >
          <img
            src="/opencoach-logo.png"
            alt="OpenCoach"
            className="
              mx-auto
              h-[72px]
              w-[72px]
              object-contain
            "
          />

          <h1
            className="
              mt-2
              text-[22px]
              font-bold
              tracking-[-0.04em]
              text-[var(--oc-text)]
             
            "
          >
            {invitation ? 'Rejoindre OpenCoach' : 'Créer un compte'}
          </h1>

          <p
            className="
              mt-1
              text-[13px]
              text-[var(--oc-muted)]
             
            "
          >
            {invitation
              ? 'Tu as été invité(e) : choisis ton code PIN pour créer ton compte.'
              : 'Configure ton espace OpenCoach.'}
          </p>
        </div>


        <form
          onSubmit={
            handleSubmit
          }
          className="
            rounded-[16px]
            border
            border-[var(--oc-border)]
            bg-[var(--oc-surface)]
            p-4
            shadow-sm
           
           
          "
        >
          <div
            className="
              flex
              items-center
              gap-2.5
            "
          >
            <div
              className="
                flex
                h-9
                w-9
                items-center
                justify-center
                rounded-[10px]
                bg-[var(--oc-accent-soft)]
                text-[var(--oc-accent)]
               
               
              "
            >
              <UserPlus
                className="h-4 w-4"
              />
            </div>

            <div>
              <p
                className="
                  text-[13px]
                  font-semibold
                  text-[var(--oc-text)]
                 
                "
              >
                Ton compte
              </p>

              <p
                className="
                  text-[13px]
                  text-[var(--oc-muted)]
                "
              >
                Informations personnelles
                et accès sécurisé.
              </p>
            </div>
          </div>


          <div
            className="
              mt-4
              grid
              gap-3
              sm:grid-cols-2
            "
          >
            <Field
              icon={User}
              label="Prénom"
            >
              <input
                value={firstName}
                onChange={(event) => {
                  setFirstName(
                    event.target.value,
                  )
                  setError(null)
                }}
                autoComplete="given-name"
                className="auth-create-input"
              />
            </Field>

            <Field
              icon={User}
              label="Nom"
            >
              <input
                value={lastName}
                onChange={(event) => {
                  setLastName(
                    event.target.value,
                  )
                  setError(null)
                }}
                autoComplete="family-name"
                className="auth-create-input"
              />
            </Field>
          </div>


          <div className="mt-3">
            <Field
              icon={AtSign}
              label="Adresse e-mail"
            >
              <input
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(
                    event.target.value,
                  )
                  setError(null)
                }}
                autoComplete="email"
                placeholder="prenom.nom@email.fr"
                readOnly={invitation !== undefined}
                className="auth-create-input"
              />
            </Field>
          </div>


          <div
            className="
              mt-3
              rounded-[10px]
              border
              border-[var(--oc-accent)]/30
              bg-[var(--oc-accent-soft)]
              px-3
              py-2.5
             
             
            "
          >
            <p
              className="
                text-[13px]
                font-bold
                                                text-[var(--oc-accent)]
               
              "
            >
              Identifiant OpenCoach
            </p>

            <div
              className="
                mt-1
                flex
                items-center
                justify-between
              "
            >
              <span
                className="
                  font-mono
                  text-[15px]
                  font-semibold
                  text-[var(--oc-text)]
                 
                "
              >
                {identifier}
              </span>

              <span
                className="
                  text-[13px]
                  text-[var(--oc-muted)]
                "
              >
                automatique
              </span>
            </div>

            <p
              className="
                mt-1
                text-[13px]
                text-[var(--oc-muted)]
              "
            >
              2 lettres du nom +
              1 du prénom +
              3 chiffres.
            </p>
          </div>


          <div
            className="
              mt-3
              grid
              gap-3
              sm:grid-cols-2
            "
          >
            <Field
              icon={LockKeyhole}
              label="Code PIN"
            >
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(event) => {
                  setPin(
                    sanitizePin(
                      event.target.value,
                    ),
                  )
                  setError(null)
                }}
                className="auth-create-input"
              />
            </Field>

            <Field
              icon={LockKeyhole}
              label="Confirmer"
            >
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={confirmPin}
                onChange={(event) => {
                  setConfirmPin(
                    sanitizePin(
                      event.target.value,
                    ),
                  )
                  setError(null)
                }}
                className="auth-create-input"
              />
            </Field>
          </div>


          {createdUsername && (
            <div
              className="
                mt-3
                rounded-[9px]
                border
                border-[var(--oc-accent)]/30
                bg-[var(--oc-accent-soft)]
                px-3
                py-2.5
                text-[13px]
                text-[var(--oc-accent)]
               
               
              "
            >
              <p
                className="
                  font-semibold
                "
              >
                Compte créé avec succès
              </p>

              <p className="mt-1">
                Ton identifiant :
              </p>

              <p
                className="
                  mt-1
                  font-mono
                  text-[15px]
                  font-bold
                                  "
              >
                {createdUsername}
              </p>

              <button
                type="button"
                onClick={
                  onBackToLogin
                }
                className="
                  mt-2
                  font-semibold
                  underline
                  underline-offset-2
                "
              >
                Aller à la connexion
              </button>
            </div>
          )}


          <label className="mt-4 flex items-start gap-3 text-[13px] leading-[1.45] text-[var(--oc-text)]">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--oc-accent)]"
              checked={consent}
              onChange={event => setConsent(event.target.checked)}
            />
            <span>{CONSENT_TEXT} <ConsentLinks /></span>
          </label>

          {error && (
            <div
              className="
                mt-3
                rounded-[9px]
                border
                border-amber-500/15
                bg-amber-50
                px-3
                py-2
                text-[13px]
                font-medium
                text-amber-700
                dark:bg-amber-500/10
                dark:text-amber-400
              "
            >
              {error}
            </div>
          )}


          <button
            type="submit"
            disabled={
              loading
              || createdUsername !== null
            }
            className="
              mt-4
              flex
              h-11
              w-full
              items-center
              justify-center
              gap-2
              rounded-full
              bg-[var(--oc-accent-solid)]
              text-[13px]
              font-semibold
              text-white
              hover:bg-[var(--oc-accent-solid-hover)]
             
             
             enabled:active:scale-[0.96]"
          >
            <UserPlus
              className="h-4 w-4"
            />

            {
              loading
                ? 'Création…'
                : 'Créer mon compte'
            }
          </button>
        </form>


        <div
          className="
            mt-4
            flex
            items-center
            justify-center
            gap-1.5
            text-[13px]
            text-[var(--oc-muted)]
          "
        >
          <ShieldCheck
            className="h-3 w-3"
          />

          Compte personnel sécurisé · OpenCoach
        </div>
      </div>
    </main>
  )
}


function Field({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof User
  label: string
  children: ReactNode
}) {
  return (
    <label>
      <span
        className="
          mb-1.5
          block
          text-[13px]
          font-semibold
          text-[var(--oc-muted)]
         
        "
      >
        {label}
      </span>

      <div
        className="
          flex
          h-10
          items-center
          gap-2
          rounded-[9px]
          border
          border-[var(--oc-border)]
          bg-[var(--oc-surface-muted)]
          px-3
         
         
        "
      >
        <Icon
          className="
            h-3.5
            w-3.5
            shrink-0
            text-[var(--oc-muted)]
          "
        />

        {children}
      </div>
    </label>
  )
}
