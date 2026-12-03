import {
  Star,
} from 'lucide-react'


export function FeelingCard({
  icon: Icon,
  title,
  description,
  saving,
  children,
}: {
  icon: typeof Star
  title: string
  description: string
  saving: boolean
  children: React.ReactNode
}) {
  return (
    <section
      className="
        relative
        overflow-hidden
        rounded-[13px]
        border
        border-black/[0.065]
        bg-white
        p-4
        transition
        dark:border-white/[0.065]
        dark:bg-[#151b1f]
      "
    >
      <div
        className="
          pointer-events-none
          absolute
          -right-12
          -top-16
          h-28
          w-28
          rounded-full
          bg-emerald-500/[0.05]
          blur-3xl
        "
      />

      <div
        className="
          relative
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
            rounded-[9px]
            bg-emerald-500/[0.08]
            text-emerald-600
            dark:text-emerald-400
          "
        >
          <Icon
            className="
              h-4
              w-4
            "
          />
        </div>

        <div
          className="
            min-w-0
            flex-1
          "
        >
          <div
            className="
              flex
              items-center
              gap-2
            "
          >
            <h2
              className="
                text-[13px]
                font-semibold
                text-slate-800
                dark:text-slate-200
              "
            >
              {title}
            </h2>

            {saving && (
              <span
                className="
                  h-3.5
                  w-3.5
                  animate-spin
                  rounded-full
                  border-2
                  border-emerald-500/20
                  border-t-emerald-500
                "
              />
            )}
          </div>

          <p
            className="
              mt-0.5
              text-[10px]
              leading-4
              text-slate-400
              dark:text-slate-500
            "
          >
            {description}
          </p>
        </div>
      </div>

      <div
        className="
          relative
          mt-4
        "
      >
        {children}
      </div>
    </section>
  )
}
