/**
 * Encart « Chez Cloudflare » : ce qu'il reste à faire sur le site de
 * Cloudflare pour obtenir le jeton et relier le domaine. Tout est visible
 * d'un coup (rien ne se déplie).
 */

import { BookOpen } from 'lucide-react'

const CODE = 'rounded bg-[var(--oc-surface)] px-1.5 py-0.5 font-mono text-[13px] text-[var(--oc-text)]'

const STEPS: { title: string; lines: React.ReactNode[] }[] = [
  {
    title: 'Créer le tunnel',
    lines: [
      <>Sur <span className="font-semibold text-[var(--oc-text)]">dash.cloudflare.com</span>, ouvre Zero Trust → Réseaux → Tunnels (parfois rangé dans « Connecteurs »).</>,
      <>Touche « Créer un tunnel », choisis le type « Cloudflared » et donne-lui un nom, par exemple <code className={CODE}>opencoach</code>.</>,
    ],
  },
  {
    title: 'Copier le jeton',
    lines: [
      <>À l’étape d’installation du connecteur, choisis n’importe quel système (Debian par exemple) et copie la commande affichée.</>,
      <><span className="font-semibold text-[var(--oc-text)]">Ne la lance pas</span> : colle-la plus bas, OpenCoach en tire le jeton. Puis touche « Suivant » chez Cloudflare.</>,
    ],
  },
  {
    title: 'Relier ton domaine',
    lines: [
      <>Dans « Nom d’hôte public » (ou « Routes d’application publiées »), choisis un sous-domaine, par exemple <code className={CODE}>coach</code>, et ton domaine.</>,
      <>Service : type <code className={CODE}>HTTP</code>, adresse <code className={CODE}>localhost:80</code>. Enregistre.</>,
    ],
  },
  {
    title: 'Finir ici',
    lines: [
      <>Colle la commande dans « Jeton du tunnel » et touche « Essayer et enregistrer ».</>,
      <>L’état passe à « Connecté » ici, et le tunnel apparaît « Healthy » (en bonne santé) chez Cloudflare. Ton adresse marche quelques secondes après.</>,
    ],
  },
]

export function CloudflareGuide() {
  return (
    <section className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4" aria-label="Chez Cloudflare">
      <div className="flex items-center gap-2">
        <BookOpen className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
        <h3 className="text-[15px] font-bold text-[var(--oc-text)]">Chez Cloudflare</h3>
      </div>
      <p className="mt-2 text-[13px] leading-[1.55] text-[var(--oc-muted)]">
        Il te faut un compte Cloudflare (gratuit) et ton nom de domaine géré par Cloudflare. Rien à ouvrir sur ta box : c’est la VM qui
        appelle Cloudflare. Compte une dizaine de minutes, une seule fois.
      </p>
      <ol className="mt-3 grid gap-3 sm:grid-cols-2">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3 rounded-[12px] bg-[var(--oc-surface-muted)] p-3">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-solid)] text-[13px] font-bold text-white"
            >
              {index + 1}
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[var(--oc-text)]">{step.title}</p>
              {step.lines.map((line, position) => (
                <p key={position} className="mt-1 text-[13px] leading-[1.5] text-[var(--oc-text-secondary)]">{line}</p>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-3 space-y-1 text-[13px] leading-[1.5] text-[var(--oc-muted)]">
        <p><span className="font-semibold text-[var(--oc-text)]">Tunnel déjà créé ?</span> Ouvre-le chez Cloudflare, touche « Configurer » : la commande avec le jeton y est affichée.</p>
        <p><span className="font-semibold text-[var(--oc-text)]">Jeton changé chez Cloudflare ?</span> Recolle le nouveau ici, l’ancien cesse de marcher.</p>
        <p><span className="font-semibold text-[var(--oc-text)]">Garde-le pour toi :</span> ce jeton suffit à faire tourner ton tunnel ailleurs.</p>
      </div>
    </section>
  )
}
