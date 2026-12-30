/**
 * Administration → Confidentialité : qui est responsable des données (affiché dans les
 * pages publiques), liens vers les textes, registre des traitements à télécharger.
 */

import { Download, ExternalLink, Scale } from 'lucide-react'
import { useEffect, useState } from 'react'

import { useToast } from '../../components/ui/ToastProvider'
import { fetchLegal, saveLegalSettings } from '../legal/legalApi'
import type { LegalInfo } from '../legal/legalContent'
import { LEGAL_PATHS } from '../legal/legalRoute'
import { registerText } from './legalRegister'
import { SkeletonBlocks, SkeletonCard } from '../../components/feedback/Skeletons'

const PRIMARY = 'inline-flex items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-4 py-2 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50'
const SECONDARY = 'inline-flex items-center justify-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-2 text-[14px] font-semibold text-[var(--oc-accent)] transition hover:border-[var(--oc-accent)]'
const FIELD = 'mt-1 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2 text-[16px] text-[var(--oc-text)] sm:text-[14px]'
const CARD = 'rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4'

function download(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'registre-des-traitements-opencoach.txt'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function LegalSection() {
  const [info, setInfo] = useState<LegalInfo | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    let alive = true
    fetchLegal()
      .then(value => {
        if (!alive) return
        setInfo(value)
        setName(value.controller_name)
        setEmail(value.contact_email)
      })
      .catch(() => { if (alive) setInfo({ controller_name: '', contact_email: '', version: 1, updated_on: '' }) })
    return () => { alive = false }
  }, [])

  if (!info) return <SkeletonBlocks label="Chargement de la confidentialité"><SkeletonCard lines={3} /><SkeletonCard lines={2} /></SkeletonBlocks>

  const save = async () => {
    setBusy(true)
    try {
      const saved = await saveLegalSettings({ controller_name: name, contact_email: email })
      setInfo(saved)
      toast({ type: 'success', title: 'Confidentialité enregistrée.' })
    } catch (reason) {
      toast({ type: 'error', title: reason instanceof Error ? reason.message : 'Enregistrement impossible.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <section className={CARD} aria-label="Responsable des données">
        <h3 className="text-[16px] font-bold text-[var(--oc-text)]">Responsable des données</h3>
        <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-muted)]">
          Affichés dans la page Confidentialité et les conditions d’utilisation, lisibles sans compte. C’est la personne (ou
          l’association) qui administre ce serveur et que les athlètes peuvent contacter.
        </p>
        {!info.controller_name && (
          <p className="mt-3 rounded-[10px] bg-[var(--oc-accent-soft)] px-3 py-2 text-[14px] text-[var(--oc-text)]">
            Pas encore renseigné : les pages disent « l’administrateur de ce serveur ».
          </p>
        )}
        <label className="mt-3 block text-[13px] font-semibold text-[var(--oc-text)]">
          Nom
          <input className={FIELD} value={name} maxLength={120} onChange={event => setName(event.target.value)} autoComplete="name" />
        </label>
        <label className="mt-3 block text-[13px] font-semibold text-[var(--oc-text)]">
          E-mail de contact
          <input className={FIELD} type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" />
        </label>
        <div className="mt-4 flex justify-end">
          <button type="button" className={PRIMARY} disabled={busy} onClick={() => { void save() }}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </section>

      <section className={CARD} aria-label="Les textes">
        <h3 className="text-[16px] font-bold text-[var(--oc-text)]">Les textes</h3>
        <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-muted)]">
          Version {info.version}. Chaque athlète les accepte à la création de son compte (consentement explicite aux données de
          santé) ; un compte créé avant, ou depuis Comptes, les accepte à sa prochaine ouverture.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a className={SECONDARY} href={LEGAL_PATHS.privacy} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" aria-hidden="true" />Confidentialité</a>
          <a className={SECONDARY} href={LEGAL_PATHS.terms} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" aria-hidden="true" />Conditions d’utilisation</a>
        </div>
      </section>

      <section className={CARD} aria-label="Registre des traitements">
        <h3 className="text-[16px] font-bold text-[var(--oc-text)]">Registre des traitements</h3>
        <p className="mt-1 text-[14px] leading-[1.5] text-[var(--oc-muted)]">
          Le RGPD demande de tenir ce registre. En voici un prérempli pour OpenCoach, avec ton nom et ton contact : relis-le et
          complète les passages entre crochets.
        </p>
        <div className="mt-3 flex justify-end">
          <button type="button" className={SECONDARY} onClick={() => download(registerText(info))}><Download className="h-4 w-4" aria-hidden="true" />Télécharger</button>
        </div>
      </section>

      <section className={`${CARD} flex gap-3`} aria-label="Avant d’ouvrir au public">
        <Scale className="mt-0.5 h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
        <p className="text-[14px] leading-[1.5] text-[var(--oc-text)]">
          <strong>Avant d’ouvrir au public.</strong> Héberger les données de santé d’autres personnes peut relever de
          l’hébergement de données de santé (HDS). Ces textes et ce registre sont un point de départ, pas un avis juridique :
          fais-les relire par un juriste.
        </p>
      </section>
    </div>
  )
}
