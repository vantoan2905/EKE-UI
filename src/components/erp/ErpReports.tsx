import { useEffect, useState } from 'react'
import { erpApi, type ReportRow, type Statement } from '../../lib/erpApi'
import { REPORTS } from './doctypes'

const HIDDEN = new Set(['id', 'account_id', 'item_id', 'warehouse_id', 'party_id', 'document_id', 'voucher_id', 'against_voucher_id'])

function RowsTable({ rows }: { rows: ReportRow[] }) {
  if (!rows.length) return <p className="text-sm">No entries for this period.</p>
  const columns = Object.keys(rows[0]).filter(column => !HIDDEN.has(column))
  return (
    <table className="w-full text-sm">
      <thead><tr className="text-left text-[var(--muted-foreground)]">{columns.map(column => <th key={column} className="py-1">{column.replaceAll('_', ' ')}</th>)}</tr></thead>
      <tbody>{rows.map((row, index) => (
        <tr key={index} className="border-t border-[var(--border)]">{columns.map(column => <td key={column} className="py-1">{String(row[column] ?? '')}</td>)}</tr>
      ))}</tbody>
    </table>
  )
}

export function ErpReports({ companyId, onError }: { companyId: string; onError: (error: unknown) => void }) {
  const [report, setReport] = useState<string>(REPORTS[0].slug)
  const [data, setData] = useState<ReportRow[] | Statement | null>(null)

  useEffect(() => {
    let active = true
    setData(null)
    erpApi.report(report, companyId).then(result => { if (active) setData(result) }, error => { if (active) onError(error) })
    return () => { active = false }
  }, [report, companyId, onError])

  const totals = data && !Array.isArray(data)
    ? Object.entries(data).filter(([key, value]) => key !== 'lines' && !Array.isArray(value))
    : []
  return (
    <section aria-label="Reports" className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
      <label className="text-sm">Report{' '}
        <select className="rounded border border-[var(--border)] bg-transparent px-2 py-1" value={report} onChange={event => setReport(event.target.value)}>
          {REPORTS.map(item => <option key={item.slug} value={item.slug}>{item.title}</option>)}
        </select>
      </label>
      {totals.length > 0 && (
        <dl className="grid w-80 grid-cols-2 gap-1 text-sm">
          {totals.map(([key, value]) => <div key={key} className="contents"><dt>{key.replaceAll('_', ' ')}</dt><dd className="text-right">{String(value)}</dd></div>)}
        </dl>
      )}
      {data && <RowsTable rows={Array.isArray(data) ? data : data.lines}/>}
    </section>
  )
}
