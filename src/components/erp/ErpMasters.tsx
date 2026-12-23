import { useState } from 'react'
import { erpApi } from '../../lib/erpApi'
import { Button } from '../ui/button'
import type { ErpMasters as Masters } from './useErpMasters'

const field = 'rounded border border-[var(--border)] bg-transparent px-2 py-1 text-sm'
type Props = { masters: Masters; onChanged: () => Promise<void>; onError: (error: unknown) => void }

export function ErpMasters({ masters, onChanged, onError }: Props) {
  const [partyKind, setPartyKind] = useState<'customers' | 'suppliers'>('customers')
  const [partyName, setPartyName] = useState('')
  const [item, setItem] = useState({ code: '', name: '', selling_rate: '', buying_rate: '', is_stock_item: true })

  async function save(task: () => Promise<unknown>, reset: () => void) {
    try { await task(); reset(); await onChanged() } catch (error) { onError(error) }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section aria-label="Parties" className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
        <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); void save(() => erpApi.createParty(partyKind, { name: partyName }), () => setPartyName('')) }}>
          <select aria-label="Party type" className={field} value={partyKind} onChange={event => setPartyKind(event.target.value as 'customers' | 'suppliers')}>
            <option value="customers">Customer</option><option value="suppliers">Supplier</option>
          </select>
          <input aria-label="Party name" className={field} placeholder="Name" value={partyName} onChange={event => setPartyName(event.target.value)} required/>
          <Button size="sm" type="submit">Add</Button>
        </form>
        <ul className="text-sm">{masters[partyKind].map(party => <li key={party.id}>{party.name}</li>)}</ul>
      </section>
      <section aria-label="Items" className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
        <form className="flex flex-wrap gap-2" onSubmit={event => {
          event.preventDefault()
          void save(() => erpApi.createItem({ ...item, selling_rate: item.selling_rate || '0', buying_rate: item.buying_rate || '0' }),
            () => setItem({ code: '', name: '', selling_rate: '', buying_rate: '', is_stock_item: true }))
        }}>
          <input aria-label="Item code" className={`${field} w-24`} placeholder="Code" value={item.code} onChange={event => setItem({ ...item, code: event.target.value })} required/>
          <input aria-label="Item name" className={field} placeholder="Name" value={item.name} onChange={event => setItem({ ...item, name: event.target.value })} required/>
          <input aria-label="Selling rate" className={`${field} w-24`} placeholder="Sell" inputMode="decimal" value={item.selling_rate} onChange={event => setItem({ ...item, selling_rate: event.target.value })}/>
          <input aria-label="Buying rate" className={`${field} w-24`} placeholder="Buy" inputMode="decimal" value={item.buying_rate} onChange={event => setItem({ ...item, buying_rate: event.target.value })}/>
          <label className="text-sm"><input type="checkbox" checked={item.is_stock_item} onChange={event => setItem({ ...item, is_stock_item: event.target.checked })}/> Stock item</label>
          <Button size="sm" type="submit">Add</Button>
        </form>
        <table className="w-full text-sm">
          <tbody>{masters.items.map(row => (
            <tr key={row.id} className="border-t border-[var(--border)]">
              <td className="py-1">{row.code}</td><td>{row.name}</td><td>{row.is_stock_item ? 'Stock' : 'Service'}</td>
              <td className="text-right">{row.selling_rate}</td><td className="text-right">{row.buying_rate}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>
    </div>
  )
}
