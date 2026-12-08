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
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        p-4
        transition
       
       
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
          bg-[var(--oc-accent-soft)]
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
            bg-[var(--oc-accent-soft)]
            text-[var(--oc-accent)]
           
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
                text-[var(--oc-text)]
               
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
                  border-[var(--oc-accent)]/30
                  border-t-[var(--oc-accent)]
                "
              />
            )}
          </div>

          <p
            className="
              mt-0.5
              text-[13px]
              leading-4
              text-[var(--oc-muted)]
             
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
