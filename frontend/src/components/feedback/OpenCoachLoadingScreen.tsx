interface OpenCoachLoadingScreenProps {
  message?: string
}


export function OpenCoachLoadingScreen({
  message = 'Préparation de votre espace…',
}: OpenCoachLoadingScreenProps) {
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
        bg-[#f5f7f6]
        px-6
       
      "
    >
      <div
        className="
          pointer-events-none
          absolute
          left-1/2
          top-1/3
          h-72
          w-72
          -translate-x-1/2
          rounded-full
          bg-[var(--oc-success-soft)]
          blur-3xl
        "
      />

      <div
        className="
          relative
          flex
          flex-col
          items-center
          text-center
        "
      >
        <img
          src="/opencoach-logo.png"
          alt="OpenCoach"
          className="
            h-[76px]
            w-[76px]
            object-contain
            sm:h-20
            sm:w-20
          "
        />

        <div
          className="
            mt-6
            flex
            h-9
            w-9
            items-center
            justify-center
          "
          aria-label="Chargement"
          role="status"
        >
          <span
            className="
              h-7
              w-7
              animate-spin
              rounded-full
              border-[2.5px]
              border-[var(--oc-border)]
              border-t-[var(--oc-accent)]
             
              dark:border-t-[var(--oc-accent)]
            "
          />
        </div>

        <p
          className="
            mt-3
            text-[13px]
            font-medium
            text-[var(--oc-muted)]
           
          "
        >
          {message}
        </p>

        <p
          className="
            mt-1
            text-[13px]
            font-semibold
                                    text-[var(--oc-muted-soft)]
           
          "
        >
          OpenCoach
        </p>
      </div>
    </main>
  )
}
