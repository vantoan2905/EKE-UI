import type { ErpDocument } from '../../lib/erpApi'
import { Button } from '../ui/button'
import { doctype } from './doctypes'
import { nameOf, type ErpMasters } from './useErpMasters'

type Action = 'submit' | 'cancel' | 'amend' | 'delete'
type Props = {
  document: ErpDocument
  masters: ErpMasters
  onAction: (action: Action) => void
  onMake: (target: string) => void
  onClose: () => void
}

const STATUS_TONE: Record<number, string> = { 0: 'bg-amber-100 text-amber-900', 1: 'bg-emerald-100 text-emerald-900', 2: 'bg-red-100 text-red-900' }

export function DocumentView({ document, masters, onAction, onMake, onClose }: Props) {
  const info = doctype(document.doctype)
  const payment = document.doctype === 'payment-entry'
  return (
    <section aria-label={document.name} className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">{document.name}</h2>
        <span className={`rounded px-2 py-0.5 text-xs ${STATUS_TONE[document.docstatus]}`}>{document.status}</span>
        <span className="text-sm text-[var(--muted-foreground)]">{info.title} · {document.posting_date}{document.party_id ? ` · ${nameOf(masters, document.party_id)}` : ''}</span>
        <Button className="ml-auto" variant="ghost" size="sm" onClick={onClose}>Back</Button>
      </header>
      <div className="flex flex-wrap gap-2">
        {document.docstatus === 0 && <>
          <Button size="sm" onClick={() => onAction('submit')}>Submit</Button>
          <Button size="sm" variant="outline" onClick={() => onAction('delete')}>Delete</Button>
        </>}
        {document.docstatus === 1 && <>
          {info.next.map(target => <Button key={target} size="sm" variant="outline" onClick={() => onMake(target)}>Create {doctype(target).title}</Button>)}
          <Button size="sm" variant="outline" onClick={() => onAction('cancel')}>Cancel</Button>
        </>}
        {document.docstatus === 2 && <Button size="sm" variant="outline" onClick={() => onAction('amend')}>Amend</Button>}
      </div>
      {payment ? (
        <dl className="grid grid-cols-2 gap-1 text-sm">
          <dt>Payment type</dt><dd>{document.payment_type}</dd>
          <dt>Paid amount</dt><dd>{document.paid_amount}</dd>
          <dt>Unallocated</dt><dd>{document.outstanding_amount}</dd>
        </dl>
      ) : null}
      <table className="w-full text-sm">
        <thead><tr className="text-left text-[var(--muted-foreground)]">
          <th className="py-1">#</th><th>{payment ? 'Invoice' : 'Item'}</th>{!payment && <><th>Qty</th><th>Rate</th></>}<th>Amount</th>{!payment && <th>Warehouse</th>}
          {['sales-order', 'purchase-order', 'quotation'].includes(document.doctype) && <><th>Fulfilled</th><th>Billed</th></>}
        </tr></thead>
        <tbody>
          {document.lines.map(line => (
            <tr key={line.id} className="border-t border-[var(--border)]">
              <td className="py-1">{line.idx}</td>
              <td>{payment ? line.source_document_id : nameOf(masters, line.item_id)}</td>
              {!payment && <><td>{line.qty}</td><td>{line.rate}</td></>}
              <td>{line.amount}</td>
              {!payment && <td>{[line.warehouse_id, line.target_warehouse_id].filter(Boolean).map(id => nameOf(masters, id)).join(' → ')}</td>}
              {['sales-order', 'purchase-order', 'quotation'].includes(document.doctype) && <><td>{line.fulfilled_qty}</td><td>{line.billed_qty}</td></>}
            </tr>
          ))}
        </tbody>
      </table>
      {!payment && (
        <dl className="ml-auto grid w-64 grid-cols-2 gap-1 text-sm">
          <dt>Net total</dt><dd className="text-right">{document.net_total}</dd>
          <dt>Tax</dt><dd className="text-right">{document.tax_total}</dd>
          <dt className="font-medium">Grand total</dt><dd className="text-right font-medium">{document.grand_total}</dd>
          {document.doctype.endsWith('invoice') && <><dt>Outstanding</dt><dd className="text-right">{document.outstanding_amount}</dd></>}
        </dl>
      )}
    </section>
  )
}
