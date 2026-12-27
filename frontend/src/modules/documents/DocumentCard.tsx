/**
 * Une carte de document (pièce d'identité, licence, personne à prévenir) :
 * valeurs à copier, fichiers joints, et toutes les actions dans « Options ».
 */

import { CircleAlert, Download, IdCard, Pencil, Phone, Siren, Trash2, Upload, BadgeCheck, type LucideIcon } from 'lucide-react'
import { useRef, useState } from 'react'

import type { ActionMenuItem } from '../../components/ui/ActionMenu'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { useToast } from '../../components/ui/ToastProvider'
import { PanelForm } from '../profile/PanelForm'
import { Field, INPUT } from '../races/formStyles'

import { deleteDocument, deleteDocumentFile, fileUrl, saveDocument, uploadDocumentFile, type AthleteDocument, type DocumentKind, type FileSide } from './documentsApi'
import { SIDE_LABELS, SPECS, telHref, validityText } from './documentText'
import { PRIMARY, openUrl } from './fileTools'
import { FileSlots } from './FileSlots'
import { CopyValue, DocCard, InfoLine } from './parts'
import { useFilePicker } from './useFilePicker'

const ICONS: Record<DocumentKind, LucideIcon> = { identity: IdCard, licence: BadgeCheck, emergency: Siren }
const ICON = 'h-4 w-4'

export function DocumentCard({ kind, document, identityTypes, onChange }: {
  kind: DocumentKind
  document: AthleteDocument | null
  identityTypes: Record<string, string>
  onChange: () => void
}) {
  const spec = SPECS[kind]
  const { toast } = useToast()
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState(false)
  // Côté choisi lu au moment de l'envoi : le sélecteur s'ouvre tout de suite (Safari refuse un sélecteur ouvert en différé).
  const side = useRef<FileSide>('front')
  const picker = useFilePicker(file => uploadDocumentFile(kind, side.current, file), onChange)
  const files = document?.files ?? []
  const pick = (target: FileSide) => {
    side.current = target
    picker.pick()
  }
  const fail = (reason: unknown) => toast({ type: 'error', title: 'Action impossible', message: reason instanceof Error ? reason.message : undefined })

  const actions: ActionMenuItem[] = document === null ? [] : [
    { key: 'edit', label: 'Modifier', icon: <Pencil className={ICON} aria-hidden="true" />, onSelect: () => setEditing(true) },
    ...spec.sides.flatMap(target => {
      const file = files.find(item => item.side === target)
      const name = spec.sides.length > 1 ? ` (${SIDE_LABELS[target].toLowerCase()})` : ''
      return [
        { key: `up-${target}`, label: `${file ? 'Remplacer' : 'Ajouter'} la photo${name}`, description: 'PDF ou photo', icon: <Upload className={ICON} aria-hidden="true" />, onSelect: () => pick(target), disabled: picker.busy },
        ...(file ? [
          { key: `dl-${target}`, label: `Télécharger${name}`, icon: <Download className={ICON} aria-hidden="true" />, onSelect: () => openUrl(`${fileUrl(kind, target)}?download=true`, true) },
          { key: `rm-${target}`, label: `Retirer la photo${name}`, icon: <Trash2 className={ICON} aria-hidden="true" />, onSelect: () => { void deleteDocumentFile(kind, target).then(onChange).catch(fail) } },
        ] : []),
      ]
    }),
    { key: 'delete', label: 'Tout retirer', description: 'Informations et fichiers', icon: <Trash2 className={ICON} aria-hidden="true" />, onSelect: () => setConfirm(true) },
  ]

  const fields = document?.fields ?? {}
  const validity = document ? validityText(document) : null
  const warn = document?.status === 'expired' || document?.status === 'soon'

  return (
    <DocCard title={kind === 'identity' && document ? document.label : spec.title} label={spec.title} icon={ICONS[kind]} actions={actions}>
      {picker.element}
      {document === null ? (
        <>
          <p className="mt-2 text-[14px] leading-[1.5] text-[var(--oc-muted)]">{spec.intro}</p>
          <FileSlots kind={kind} sides={spec.sides} files={[]} busy={picker.busy} onPick={pick} />
          <button type="button" className={`${PRIMARY} mt-3`} onClick={() => setEditing(true)}>{spec.sides.length ? 'Remplir les informations' : 'Ajouter'}</button>
        </>
      ) : (
        <>
          {validity && (
            <p className={`mt-3 flex items-center gap-1.5 text-[15px] font-bold ${warn ? 'text-[var(--oc-warning)]' : 'text-[var(--oc-text)]'}`}>
              {warn && <CircleAlert className="h-4 w-4" aria-hidden="true" />}{validity}
            </p>
          )}
          {spec.fields.filter(field => field.copy && fields[field.key]).map(field => (
            kind === 'emergency' && field.key === 'phone'
              ? <PhoneValue key={field.key} name={fields.name} relation={fields.relation} phone={fields.phone} />
              : <CopyValue key={field.key} label={field.label} value={fields[field.key]} />
          ))}
          <div className="mt-2">
            {spec.fields
              .filter(field => !field.copy && field.type !== 'select' && fields[field.key] && !(kind === 'emergency' && (field.key === 'name' || field.key === 'relation')))
              .map(field => (
                <InfoLine key={field.key} label={field.label}>
                  {field.type === 'tel' ? <a className="text-[var(--oc-accent)]" href={telHref(fields[field.key])}>{fields[field.key]}</a> : fields[field.key]}
                </InfoLine>
              ))}
          </div>
          <FileSlots kind={kind} sides={spec.sides} files={files} busy={picker.busy} onPick={pick} />
        </>
      )}

      {editing && (
        <DocumentForm kind={kind} document={document} identityTypes={identityTypes} onClose={() => setEditing(false)} onSaved={onChange} />
      )}
      {confirm && (
        <ConfirmDialog
          open
          title={`Retirer : ${spec.title.toLowerCase()} ?`}
          confirmLabel="Retirer"
          tone="danger"
          onConfirm={() => { setConfirm(false); void deleteDocument(kind).then(onChange).catch(fail) }}
          onCancel={() => setConfirm(false)}
        >
          Les informations et les fichiers seront effacés d’OpenCoach.
        </ConfirmDialog>
      )}
    </DocCard>
  )
}

function PhoneValue({ name, relation, phone }: { name?: string, relation?: string, phone: string }) {
  return (
    <div className="mt-3 flex items-center gap-3 rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-[var(--oc-text)]">{name}{relation ? <span className="font-medium text-[var(--oc-muted)]"> · {relation}</span> : null}</p>
        <p className="select-all font-mono text-[18px] font-bold tracking-[0.03em] text-[var(--oc-text)]">{phone}</p>
      </div>
      <a href={telHref(phone)} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white" aria-label={`Appeler ${name ?? ''}`}>
        <Phone className="h-4 w-4" aria-hidden="true" /> Appeler
      </a>
    </div>
  )
}

function DocumentForm({ kind, document, identityTypes, onClose, onSaved }: {
  kind: DocumentKind
  document: AthleteDocument | null
  identityTypes: Record<string, string>
  onClose: () => void
  onSaved: () => void
}) {
  const spec = SPECS[kind]
  const [values, setValues] = useState<Record<string, string>>(() => ({ doc_type: kind === 'identity' ? 'id_card' : '', ...(document?.fields ?? {}) }))
  const [expires, setExpires] = useState(document?.expires_on ?? '')
  const set = (key: string, value: string) => setValues(current => ({ ...current, [key]: value }))
  return (
    <PanelForm
      eyebrow="Mes documents"
      title={spec.title}
      saved="Document enregistré"
      hint="Chiffré dans OpenCoach, visible par toi seul et gardé dans les sauvegardes."
      onClose={onClose}
      onSave={async () => {
        const cleaned = Object.fromEntries(Object.entries(values).filter(([, value]) => value.trim()))
        await saveDocument(kind, cleaned, spec.expires ? expires || null : null)
        onSaved()
      }}
    >
      {spec.fields.map(field => (
        <Field key={field.key} label={field.label} optional={!(kind === 'emergency' && (field.key === 'name' || field.key === 'phone'))}>
          {field.type === 'select' ? (
            <select className={INPUT} value={values[field.key] ?? ''} onChange={event => set(field.key, event.target.value)}>
              {Object.entries(identityTypes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          ) : field.type === 'textarea' ? (
            <textarea className={`${INPUT} h-auto min-h-[72px] py-2`} value={values[field.key] ?? ''} maxLength={field.maxLength} onChange={event => set(field.key, event.target.value)} />
          ) : (
            <input
              className={INPUT}
              type={field.type === 'tel' ? 'tel' : 'text'}
              inputMode={field.type === 'tel' ? 'tel' : undefined}
              autoComplete="off"
              value={values[field.key] ?? ''}
              maxLength={field.maxLength}
              placeholder={field.placeholder}
              required={kind === 'emergency' && (field.key === 'name' || field.key === 'phone')}
              onChange={event => set(field.key, event.target.value)}
            />
          )}
        </Field>
      ))}
      {spec.expires && (
        <Field label="Valable jusqu’au" optional>
          <input className={INPUT} type="date" value={expires} onChange={event => setExpires(event.target.value)} />
        </Field>
      )}
    </PanelForm>
  )
}
