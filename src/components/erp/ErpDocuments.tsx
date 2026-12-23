import { useCallback, useEffect, useState } from 'react'
import { erpApi, type DocumentInput, type DocumentSummary, type ErpDocument } from '../../lib/erpApi'
import { Button } from '../ui/button'
import { DocumentForm } from './DocumentForm'
import { DocumentView } from './DocumentView'
import { DOCTYPES, doctype } from './doctypes'
import { nameOf, type ErpMasters } from './useErpMasters'

type Props = { companyId: string; masters: ErpMasters; onError: (error: unknown) => void }

export function ErpDocuments({ companyId, masters, onError }: Props) {
  const [slug, setSlug] = useState('sales-order')
  const [documents, setDocuments] = useState<DocumentSummary[]>([])
  const [open, setOpen] = useState<ErpDocument | null>(null)
  const [creating, setCreating] = useState(false)
  const info = doctype(slug)

  const reload = useCallback(async () => {
    try { setDocuments(await erpApi.documents(slug, companyId)) } catch (error) { onError(error) }
  }, [slug, companyId, onError])
  useEffect(() => { void reload() }, [reload])

  async function run(task: () => Promise<ErpDocument | void>) {
    try {
      const result = await task()
      if (result && result.doctype !== slug) setSlug(result.doctype)
      setOpen(result || null)
      setCreating(false)
      await reload()
    } catch (error) { onError(error) }
  }

  async function save(body: DocumentInput) {
    await run(() => erpApi.createDocument(slug, body))
  }

  return (
    <div className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label>Document{' '}
          <select className="rounded border border-[var(--border)] bg-transparent px-2 py-1" value={slug} onChange={event => { setSlug(event.target.value); setOpen(null); setCreating(false) }}>
            {(['Selling', 'Buying', 'Stock', 'Accounts'] as const).map(module => (
              <optgroup key={module} label={module}>
                {DOCTYPES.filter(item => item.module === module).map(item => <option key={item.slug} value={item.slug}>{item.title}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <Button size="sm" onClick={() => { setOpen(null); setCreating(true) }}>New {info.title}</Button>
      </div>
      {creating && <DocumentForm key={slug} doctype={info} companyId={companyId} masters={masters} onSave={save} onCancel={() => setCreating(false)}/>}
      {open && (
        <DocumentView document={open} masters={masters} onClose={() => setOpen(null)}
          onAction={action => void run(() => action === 'delete'
            ? erpApi.deleteDocument(open.doctype, open.id)
            : erpApi.act(open.doctype, open.id, action))}
          onMake={target => void run(() => erpApi.make(open.doctype, open.id, target))}/>
      )}
      {!open && !creating && (
        <table className="w-full text-sm" aria-label={`${info.title} list`}>
          <thead><tr className="text-left text-[var(--muted-foreground)]">
            <th className="py-1">Name</th><th>Status</th><th>Date</th><th>Party</th><th className="text-right">Grand total</th><th className="text-right">Outstanding</th>
          </tr></thead>
          <tbody>
            {documents.map(item => (
              <tr key={item.id} className="cursor-pointer border-t border-[var(--border)] hover:bg-[var(--muted)]"
                onClick={() => void run(() => erpApi.document(slug, item.id))}>
                <th scope="row" className="py-1 text-left font-normal">{item.name}</th>
                <td>{item.status}</td><td>{item.posting_date}</td><td>{nameOf(masters, item.party_id)}</td>
                <td className="text-right">{item.grand_total}</td><td className="text-right">{item.outstanding_amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!open && !creating && documents.length === 0 && <p className="text-sm">No {info.title.toLowerCase()}s yet.</p>}
    </div>
  )
}
