import { useState } from 'react'
import type { DocumentInput, LineInput } from '../../lib/erpApi'
import { Button } from '../ui/button'
import type { DoctypeInfo } from './doctypes'
import type { ErpMasters } from './useErpMasters'

const field = 'rounded border border-[var(--border)] bg-transparent px-2 py-1 text-sm'
const STOCK_ENTRY_TYPES = ['Material Receipt', 'Material Issue', 'Material Transfer']

type Props = {
  doctype: DoctypeInfo
  companyId: string
  masters: ErpMasters
  onSave: (body: DocumentInput) => Promise<void>
  onCancel: () => void
}

/** A draft form: the server fills in rates, totals and default accounts. */
export function DocumentForm({ doctype, companyId, masters, onSave, onCancel }: Props) {
  const payment = doctype.slug === 'payment-entry'
  const stockEntry = doctype.slug === 'stock-entry'
  const [paymentType, setPaymentType] = useState<'Receive' | 'Pay'>('Receive')
  const partyKind = payment ? (paymentType === 'Receive' ? 'customers' : 'suppliers') : doctype.party
  const parties = partyKind ? masters[partyKind] : []
  const [partyId, setPartyId] = useState('')
  const [postingDate, setPostingDate] = useState('')
  const [taxRate, setTaxRate] = useState('0')
  const [paidAmount, setPaidAmount] = useState('')
  const [entryType, setEntryType] = useState(STOCK_ENTRY_TYPES[0])
  const [lines, setLines] = useState<LineInput[]>(payment ? [] : [{ item_id: '', qty: '1' }])
  const [busy, setBusy] = useState(false)

  const update = (index: number, change: LineInput) =>
    setLines(current => current.map((line, i) => (i === index ? { ...line, ...change } : line)))

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      await onSave({
        company_id: companyId,
        party_id: partyId || null,
        posting_date: postingDate || null,
        tax_rate: payment || stockEntry ? undefined : taxRate,
        payment_type: payment ? paymentType : null,
        paid_amount: payment ? paidAmount : undefined,
        stock_entry_type: stockEntry ? entryType : null,
        lines: lines.map(line => ({ ...line, rate: line.rate === '' ? undefined : line.rate, warehouse_id: line.warehouse_id || null, target_warehouse_id: line.target_warehouse_id || null })),
      })
    } finally { setBusy(false) }
  }

  return (
    <form aria-label={`New ${doctype.title}`} onSubmit={submit} className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
      <h2 className="font-medium">New {doctype.title}</h2>
      <div className="flex flex-wrap gap-3 text-sm">
        {payment && (
          <label>Payment type{' '}
            <select className={field} value={paymentType} onChange={event => { setPaymentType(event.target.value as 'Receive' | 'Pay'); setPartyId('') }}>
              <option>Receive</option><option>Pay</option>
            </select>
          </label>
        )}
        {partyKind && (
          <label>{partyKind === 'customers' ? 'Customer' : 'Supplier'}{' '}
            <select className={field} value={partyId} onChange={event => setPartyId(event.target.value)} required>
              <option value="">Choose…</option>
              {parties.map(party => <option key={party.id} value={party.id}>{party.name}</option>)}
            </select>
          </label>
        )}
        {stockEntry && (
          <label>Entry type{' '}
            <select className={field} value={entryType} onChange={event => setEntryType(event.target.value)}>
              {STOCK_ENTRY_TYPES.map(type => <option key={type}>{type}</option>)}
            </select>
          </label>
        )}
        <label>Posting date{' '}<input className={field} type="date" value={postingDate} onChange={event => setPostingDate(event.target.value)}/></label>
        {payment
          ? <label>Paid amount{' '}<input className={field} inputMode="decimal" value={paidAmount} onChange={event => setPaidAmount(event.target.value)} required/></label>
          : !stockEntry && <label>Tax %{' '}<input className={`${field} w-20`} inputMode="decimal" value={taxRate} onChange={event => setTaxRate(event.target.value)}/></label>}
      </div>
      {!payment && (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-[var(--muted-foreground)]"><th>Item</th><th>Qty</th><th>Rate</th><th>{stockEntry && entryType === 'Material Receipt' ? 'Target warehouse' : 'Warehouse'}</th>{stockEntry && entryType === 'Material Transfer' && <th>Target warehouse</th>}<th/></tr></thead>
          <tbody>
            {lines.map((line, index) => {
              const warehouseField = stockEntry && entryType === 'Material Receipt' ? 'target_warehouse_id' : 'warehouse_id'
              return (
                <tr key={index}>
                  <td><select aria-label={`Item ${index + 1}`} className={field} value={line.item_id ?? ''} onChange={event => update(index, { item_id: event.target.value })} required>
                    <option value="">Choose…</option>
                    {masters.items.map(item => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
                  </select></td>
                  <td><input aria-label={`Quantity ${index + 1}`} className={`${field} w-24`} inputMode="decimal" value={line.qty ?? ''} onChange={event => update(index, { qty: event.target.value })}/></td>
                  <td><input aria-label={`Rate ${index + 1}`} className={`${field} w-28`} inputMode="decimal" placeholder="default" value={line.rate ?? ''} onChange={event => update(index, { rate: event.target.value })}/></td>
                  <td><select aria-label={`Warehouse ${index + 1}`} className={field} value={line[warehouseField] ?? ''} onChange={event => update(index, { [warehouseField]: event.target.value })}>
                    <option value="">Default</option>
                    {masters.warehouses.map(warehouse => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
                  </select></td>
                  {stockEntry && entryType === 'Material Transfer' && (
                    <td><select aria-label={`Target warehouse ${index + 1}`} className={field} value={line.target_warehouse_id ?? ''} onChange={event => update(index, { target_warehouse_id: event.target.value })} required>
                      <option value="">Choose…</option>
                      {masters.warehouses.map(warehouse => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}
                    </select></td>
                  )}
                  <td><Button type="button" variant="ghost" size="sm" aria-label={`Remove line ${index + 1}`} onClick={() => setLines(current => current.filter((_, i) => i !== index))}>×</Button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      <div className="flex gap-2">
        {!payment && <Button type="button" variant="outline" size="sm" onClick={() => setLines(current => [...current, { item_id: '', qty: '1' }])}>Add line</Button>}
        <Button type="submit" size="sm" disabled={busy}>Save draft</Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Discard</Button>
      </div>
    </form>
  )
}
