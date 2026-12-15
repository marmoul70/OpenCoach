import {
  AtSign,
  Check,
  LogOut,
  Pencil,
  X,
} from 'lucide-react'

import {
  useEffect,
  useState,
} from 'react'

import {
  fetchAccount,
  logoutAllDevices,
  updateAccountEmail,
} from './api'


export function AccountIdentitySection() {
  const [
    username,
    setUsername,
  ] = useState('')

  const [
    email,
    setEmail,
  ] = useState('')

  const [
    draftEmail,
    setDraftEmail,
  ] = useState('')

  const [
    loading,
    setLoading,
  ] = useState(true)

  const [
    editing,
    setEditing,
  ] = useState(false)

  const [
    saving,
    setSaving,
  ] = useState(false)

  const [
    error,
    setError,
  ] = useState<string | null>(
    null,
  )

  const [
    saved,
    setSaved,
  ] = useState(false)


  const [
    revoking,
    setRevoking,
  ] = useState(false)


  async function handleLogoutAllDevices() {
    if (
      !window.confirm(
        'Déconnecter OpenCoach sur tous les appareils, '
        + 'y compris celui-ci ?',
      )
    ) {
      return
    }

    setError(null)
    setRevoking(true)

    try {
      await logoutAllDevices()
      window.location.reload()
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Impossible de déconnecter les appareils.',
      )
      setRevoking(false)
    }
  }


  useEffect(() => {
    let cancelled =
      false

    void fetchAccount()
      .then((account) => {
        if (cancelled) {
          return
        }

        setUsername(
          account.username,
        )

        setEmail(
          account.email,
        )

        setDraftEmail(
          account.email,
        )
      })
      .catch((reason) => {
        if (!cancelled) {
          setError(
            reason instanceof Error
              ? reason.message
              : (
                  'Impossible de charger '
                  + 'le compte.'
                ),
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])


  async function handleSave() {
    setError(null)
    setSaved(false)

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        draftEmail.trim(),
      )
    ) {
      setError(
        'Adresse e-mail invalide.',
      )

      return
    }

    setSaving(true)

    try {
      const account =
        await updateAccountEmail(
          draftEmail.trim(),
        )

      setEmail(
        account.email,
      )

      setDraftEmail(
        account.email,
      )

      setEditing(false)
      setSaved(true)

      window.setTimeout(
        () => {
          setSaved(false)
        },
        3000,
      )
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : (
              'Impossible de modifier '
              + 'l’e-mail.'
            ),
      )
    } finally {
      setSaving(false)
    }
  }


  function cancelEdit() {
    setDraftEmail(
      email,
    )

    setEditing(false)
    setError(null)
  }


  return (
    <div
      className="
        border-t
        border-[var(--oc-border)]
       
      "
    >
      <div
        className="
          px-4
          py-3
          sm:px-5
        "
      >
        <div
          className="
            mb-3
          "
        >
          <p
            className="
              text-[13px]
              font-bold
                                          text-[var(--oc-muted)]
             
            "
          >
            Compte OpenCoach
          </p>

          <p
            className="
              mt-0.5
              text-[13px]
              text-[var(--oc-muted)]
             
            "
          >
            Informations utilisées pour
            te connecter à OpenCoach.
          </p>
        </div>


        {loading ? (
          <div
            className="
              flex
              h-16
              items-center
              justify-center
            "
          >
            <span
              className="
                h-5
                w-5
                animate-spin
                rounded-full
                border-2
                border-[var(--oc-border)]
                border-t-[var(--oc-accent)]
               
                dark:border-t-[var(--oc-accent)]
              "
            />
          </div>
        ) : (
          <div
            className="
              grid
              gap-3
              sm:grid-cols-2
            "
          >
            <div>
              <p
                className="
                  mb-1.5
                  text-[13px]
                  font-semibold
                                                      text-[var(--oc-muted)]
                 
                "
              >
                Identifiant OpenCoach
              </p>

              <div
                className="
                  flex
                  h-10
                  items-center
                  justify-between
                  gap-2
                  rounded-[9px]
                  border
                  border-[var(--oc-border)]
                  bg-[var(--oc-surface-muted)]
                  px-3
                 
                 
                "
              >
                <span
                  className="
                    truncate
                    font-mono
                    text-[13px]
                    font-semibold
                    text-[var(--oc-text)]
                   
                  "
                >
                  {username || '—'}
                </span>

                <span
                  className="
                    shrink-0
                    text-[13px]
                    font-medium
                    text-[var(--oc-muted)]
                   
                  "
                >
                  Non modifiable
                </span>
              </div>
            </div>


            <div>
              {!editing ? (
                <>
                  <p
                    className="
                      mb-1.5
                      text-[13px]
                      font-semibold
                                                                  text-[var(--oc-muted)]
                     
                    "
                  >
                    Adresse e-mail
                  </p>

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
                    <AtSign
                      className="
                        h-3.5
                        w-3.5
                        shrink-0
                        text-[var(--oc-muted)]
                      "
                    />

                    <span
                      className="
                        min-w-0
                        flex-1
                        truncate
                        text-[13px]
                        font-medium
                        text-[var(--oc-text)]
                       
                      "
                    >
                      {email || '—'}
                    </span>

                    <button
                      type="button"
                      aria-label="
                        Modifier l'adresse e-mail
                      "
                      onClick={() => {
                        setEditing(true)
                        setError(null)
                        setSaved(false)
                      }}
                      className="
                        flex
                        h-7
                        w-7
                        shrink-0
                        items-center
                        justify-center
                        rounded-[7px]
                        text-[var(--oc-muted)]
                        transition
                        hover:bg-[var(--oc-surface)]
                        hover:text-[var(--oc-text-secondary)]
                       
                       
                      "
                    >
                      <Pencil
                        className="
                          h-3
                          w-3
                        "
                      />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p
                    className="
                      mb-1.5
                      text-[13px]
                      font-semibold
                                                                  text-[var(--oc-muted)]
                     
                    "
                  >
                    Adresse e-mail
                  </p>

                  <div
                    className="
                      flex
                      h-10
                      items-center
                      gap-2
                      rounded-[9px]
                      border
                      border-[var(--oc-accent)]/30
                      bg-[var(--oc-surface-muted)]
                      px-3
                      ring-2
                      ring-[var(--oc-accent)]/20
                     
                    "
                  >
                    <AtSign
                      className="
                        h-3.5
                        w-3.5
                        shrink-0
                        text-[var(--oc-muted)]
                      "
                    />

                    <input
                      type="email"
                      value={draftEmail}
                      onChange={(event) => {
                        setDraftEmail(
                          event.target.value,
                        )
                        setError(null)
                      }}
                      autoComplete="email"
                      autoFocus
                      className="
                        min-w-0
                        flex-1
                        bg-transparent
                        text-[13px]
                        font-medium
                        text-[var(--oc-text)]
                        outline-none
                       
                      "
                    />

                    <button
                      type="button"
                      aria-label="Annuler"
                      onClick={
                        cancelEdit
                      }
                      disabled={saving}
                      className="
                        flex
                        h-7
                        w-7
                        shrink-0
                        items-center
                        justify-center
                        rounded-[7px]
                        text-[var(--oc-muted)]
                        transition
                        hover:bg-[var(--oc-surface)]
                        hover:text-[var(--oc-text-secondary)]
                        disabled:opacity-40
                       
                      "
                    >
                      <X
                        className="
                          h-3
                          w-3
                        "
                      />
                    </button>

                    <button
                      type="button"
                      aria-label="
                        Enregistrer l'adresse e-mail
                      "
                      onClick={() => {
                        void handleSave()
                      }}
                      disabled={
                        saving
                        || draftEmail.trim()
                          === email
                      }
                      className="
                        flex
                        h-7
                        w-7
                        shrink-0
                        items-center
                        justify-center
                        rounded-[7px]
                        bg-[var(--oc-accent)]
                        text-white
                        transition
                        hover:bg-[var(--oc-accent-hover)]
                        disabled:cursor-not-allowed
                        disabled:opacity-40
                      "
                    >
                      <Check
                        className="
                          h-3
                          w-3
                        "
                      />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}


        {error && (
          <div
            className="
              mt-3
              rounded-[8px]
              border
              border-red-500/15
              bg-red-50
              px-2.5
              py-2
              text-[13px]
              text-red-600
              dark:bg-red-500/[0.06]
              dark:text-red-400
            "
          >
            {error}
          </div>
        )}


        {saved && (
          <div
            className="
              mt-3
              inline-flex
              items-center
              gap-1
              text-[13px]
              font-semibold
              text-[var(--oc-accent)]
             
            "
          >
            <Check
              className="
                h-3
                w-3
              "
            />

            Adresse e-mail enregistrée.
          </div>
        )}


        {!loading && (
          <button
            type="button"
            onClick={() => {
              void handleLogoutAllDevices()
            }}
            disabled={revoking}
            className="
              oc-tap
              mt-3
              inline-flex
              items-center
              gap-1.5
              text-[13px]
              font-semibold
              text-[var(--oc-muted)]
              transition
              hover:text-red-600
              disabled:opacity-40
             
              dark:hover:text-red-400
            "
          >
            <LogOut
              className="
                h-3
                w-3
              "
            />

            {revoking
              ? 'Déconnexion…'
              : 'Déconnecter tous les appareils'}
          </button>
        )}
      </div>
    </div>
  )
}
