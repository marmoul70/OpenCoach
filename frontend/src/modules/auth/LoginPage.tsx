import { ConsentLinks } from '../legal/TermsGate'
import { takeRestoredNotice } from './restoredNotice'
import {
  KeyRound,
  LockKeyhole,
  LogIn,
  ShieldCheck,
  UserRound,
} from 'lucide-react'

import {
  useRef,
  useState,
  type FormEvent,
} from 'react'

import {
  loginWithCredentials,
} from './api'


interface LoginPageProps {
  onAuthenticated: () => void
  /** Absent quand l'inscription est fermée (compte déjà créé). */
  onCreateAccount?: () => void
  /** Inscription fermée : lien « Demander une invitation ». */
  onRequestInvitation?: () => void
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


export function LoginPage({
  onAuthenticated,
  onCreateAccount,
  onRequestInvitation,
}: LoginPageProps) {
  const [restored] = useState(takeRestoredNotice)

  const [
    username,
    setUsername,
  ] = useState('')

  const [
    pin,
    setPin,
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

  const pinRef =
    useRef<HTMLInputElement | null>(
      null,
    )


  async function handleSubmit(
    event: FormEvent,
  ) {
    event.preventDefault()

    const normalizedUsername =
      username
        .trim()
        .toLowerCase()

    if (
      normalizedUsername.length < 3
    ) {
      setError(
        'Saisis ton identifiant OpenCoach.',
      )
      return
    }

    if (
      !/^\d{6}$/.test(
        pin,
      )
    ) {
      setError(
        'Saisis les 6 chiffres du code PIN.',
      )
      return
    }

    setLoading(true)
    setError(null)

    try {
      await loginWithCredentials(
        normalizedUsername,
        pin,
      )

      onAuthenticated()
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : (
              'Identifiant ou code PIN incorrect.'
            ),
      )

      setPin('')

      window.requestAnimationFrame(
        () => {
          pinRef.current
            ?.focus()
        },
      )
    } finally {
      setLoading(false)
    }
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
        overflow-hidden
        bg-[var(--oc-page)]
        px-4
        py-8
       
      "
    >
      <div
        className="
          pointer-events-none
          absolute
          left-1/2
          top-1/4
          h-80
          w-80
          -translate-x-1/2
          rounded-full
          bg-[var(--oc-accent-soft)]
          blur-3xl
        "
      />

      <div
        className="
          relative
          w-full
          max-w-[360px]
        "
      >
        <div
          className="
            mb-5
            text-center
          "
        >
          <img
            src="/opencoach-logo.png"
            alt="OpenCoach"
            className="
              mx-auto
              h-[86px]
              w-[86px]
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
            Bienvenue
          </h1>

          <p
            className="
              mt-1
              text-[13px]
              leading-5
              text-[var(--oc-muted)]
             
            "
          >
            Accède à ton espace
            d'entraînement OpenCoach.
          </p>
        </div>

        {restored && (
          <p role="status" className="mb-3 rounded-[12px] bg-[var(--oc-accent-soft)] px-3 py-2 text-[14px] leading-snug text-[var(--oc-text)]">
            Sauvegarde restaurée. Connecte-toi avec ton identifiant et ton PIN habituels.
          </p>
        )}


        <form
          onSubmit={
            (event) =>
              void handleSubmit(
                event,
              )
          }
          className="
            rounded-[16px]
            border
            border-[var(--oc-border)]
            bg-[var(--oc-surface)]
            p-4
            shadow-[0_12px_36px_rgba(15,23,42,0.06)]
           
           
          "
        >
          <div
            className="
              flex
              items-start
              gap-3
            "
          >
            <div
              className="
                flex
                h-9
                w-9
                shrink-0
                items-center
                justify-center
                rounded-[10px]
                bg-[var(--oc-accent-soft)]
                text-[var(--oc-accent)]
               
               
              "
            >
              <LockKeyhole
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
                Connexion
              </p>

              <p
                className="
                  mt-0.5
                  text-[13px]
                  text-[var(--oc-muted)]
                 
                "
              >
                Identifiant OpenCoach
                et code PIN personnel.
              </p>
            </div>
          </div>


          <label className="mt-4 block">
            <span
              className="
                mb-1.5
                block
                text-[13px]
                font-semibold
                text-[var(--oc-muted)]
               
              "
            >
              Identifiant OpenCoach
            </span>

            <div
              className="
                flex
                h-11
                items-center
                gap-2
                rounded-[10px]
                border
                border-[var(--oc-border)]
                bg-[var(--oc-surface-muted)]
                px-3
                focus-within:border-[var(--oc-accent)]
                focus-within:ring-2
                focus-within:ring-[var(--oc-accent)]/20
               
               
              "
            >
              <UserRound
                className="
                  h-4
                  w-4
                  text-[var(--oc-muted)]
                "
              />

              <input
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(event) => {
                  setUsername(
                    event.target.value
                      .replace(
                        /[^a-zA-Z0-9]/g,
                        '',
                      )
                      .toLowerCase(),
                  )
                  setError(null)
                }}
                placeholder="ex. mac126"
                className="
                  min-w-0
                  flex-1
                  bg-transparent
                  text-[13px]
                  font-semibold
                  text-[var(--oc-text)]
                  outline-none
                  placeholder:font-normal
                  placeholder:text-[var(--oc-muted-soft)]
                 
                "
              />
            </div>
          </label>


          <label className="mt-3 block">
            <span
              className="
                mb-1.5
                block
                text-[13px]
                font-semibold
                text-[var(--oc-muted)]
               
              "
            >
              Code PIN
            </span>

            <div
              className="
                flex
                h-11
                items-center
                gap-2
                rounded-[10px]
                border
                border-[var(--oc-border)]
                bg-[var(--oc-surface-muted)]
                px-3
                focus-within:border-[var(--oc-accent)]
                focus-within:ring-2
                focus-within:ring-[var(--oc-accent)]/20
               
               
              "
            >
              <KeyRound
                className="
                  h-4
                  w-4
                  text-[var(--oc-muted)]
                "
              />

              <input
                ref={pinRef}
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="current-password"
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
                className="
                  min-w-0
                  flex-1
                  bg-transparent
                  font-mono
                  text-[16px]
                  font-semibold
                                    text-[var(--oc-text)]
                  outline-none
                 
                "
              />
            </div>
          </label>


          {error && (
            <div
              className="
                mt-3
                rounded-[9px]
                border
                border-red-500/10
                bg-red-50
                px-3
                py-2
                text-[13px]
                font-medium
                text-red-600
                dark:bg-red-500/10
                dark:text-red-400
              "
            >
              {error}
            </div>
          )}


          <button
            type="submit"
            disabled={
              loading
              || username.trim().length < 3
              || pin.length !== 6
            }
            className="
              mt-4
              flex
              h-11
              w-full
              items-center
              justify-center
              gap-2
              rounded-[11px]
              bg-[var(--oc-accent-solid)]
              px-4
              text-[13px]
              font-semibold
              text-white
              transition
              hover:bg-[var(--oc-accent-solid-hover)]
              disabled:cursor-not-allowed
              disabled:bg-slate-200
              disabled:text-[var(--oc-muted)]
             
             
              dark:disabled:bg-white/[0.07]
              dark:disabled:text-[var(--oc-text-secondary)]
            "
          >
            {loading ? (
              <>
                <span
                  className="
                    h-4
                    w-4
                    animate-spin
                    rounded-full
                    border-2
                    border-white/30
                    border-t-white
                  "
                />

                Connexion…
              </>
            ) : (
              <>
                <LogIn
                  className="h-4 w-4"
                />

                Se connecter
              </>
            )}
          </button>
        </form>


        {onRequestInvitation && !onCreateAccount && (
          <div className="mt-3 text-center">
            <span className="text-[13px] text-[var(--oc-muted)]">Pas encore de compte ?</span>
            <button
              type="button"
              onClick={onRequestInvitation}
              className="oc-tap ml-1.5 text-[13px] font-semibold text-[var(--oc-accent)]"
            >
              Demander une invitation
            </button>
          </div>
        )}

        {onCreateAccount && (
        <div
          className="
            mt-3
            text-center
          "
        >
          <span
            className="
              text-[13px]
              text-[var(--oc-muted)]
            "
          >
            Pas encore de compte ?
          </span>

          <button
            type="button"
            onClick={
              onCreateAccount
            }
            className="
              ml-1.5
              text-[13px]
              font-semibold
              text-[var(--oc-accent)]
              hover:text-[var(--oc-accent)]
             
            "
          >
            Créer un compte
          </button>
        </div>
        )}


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

          Connexion sécurisée · OpenCoach
        </div>
        <p className="mt-2 text-center text-[13px] text-[var(--oc-muted)]">
          <ConsentLinks />
        </p>
      </div>
    </main>
  )
}
