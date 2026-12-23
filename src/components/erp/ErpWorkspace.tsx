import { useCallback, useEffect, useState } from 'react'
import { erpApi, type Company } from '../../lib/erpApi'
import { Button } from '../ui/button'
import { errorMessage } from './doctypes'
import { ErpDocuments } from './ErpDocuments'
import { ErpMasters } from './ErpMasters'
import { ErpReports } from './ErpReports'
import { useErpMasters } from './useErpMasters'

const TABS = ['Documents', 'Masters', 'Reports'] as const
type Tab = (typeof TABS)[number]
const field = 'rounded border border-[var(--border)] bg-transparent px-2 py-1 text-sm'

/** ERP after ERPNext: companies, masters, the selling and buying documents, and reports. */
export function ErpWorkspace() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [companyId, setCompanyId] = useState('')
  const [tab, setTab] = useState<Tab>('Documents')
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState({ name: '', abbr: '' })
  const onError = useCallback((reason: unknown) => setError(errorMessage(reason)), [])
  const { masters, reload } = useErpMasters(companyId, onError)

  const loadCompanies = useCallback(async () => {
    try {
      const items = await erpApi.companies()
      setCompanies(items)
      setCompanyId(current => current || items[0]?.id || '')
    } catch (reason) { onError(reason) }
  }, [onError])
  useEffect(() => { void loadCompanies() }, [loadCompanies])

  async function createCompany(event: React.FormEvent) {
    event.preventDefault()
    try {
      const company = await erpApi.createCompany(draft)
      setDraft({ name: '', abbr: '' })
      setCompanyId(company.id)
      await loadCompanies()
    } catch (reason) { onError(reason) }
  }

  return (
    <div className="space-y-4 p-4">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-semibold">ERP</h1>
        {companies.length > 0 && (
          <label className="text-sm">Company{' '}
            <select className={field} value={companyId} onChange={event => setCompanyId(event.target.value)}>
              {companies.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}
            </select>
          </label>
        )}
        <nav className="flex gap-1" aria-label="ERP sections">
          {TABS.map(item => (
            <Button key={item} size="sm" variant={item === tab ? 'default' : 'ghost'} aria-pressed={item === tab} onClick={() => setTab(item)}>{item}</Button>
          ))}
        </nav>
      </header>
      {error && <p role="alert" className="text-sm text-red-700" onClick={() => setError(null)}>{error}</p>}
      <form aria-label="New company" onSubmit={createCompany} className="flex flex-wrap items-center gap-2 text-sm">
        <input aria-label="Company name" className={field} placeholder={companies.length ? 'Another company' : 'Company name'} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} required/>
        <input aria-label="Abbreviation" className={`${field} w-24`} placeholder="Abbr" value={draft.abbr} onChange={event => setDraft({ ...draft, abbr: event.target.value })} required/>
        <Button size="sm" variant="outline" type="submit">Create company</Button>
      </form>
      {companyId && tab === 'Documents' && <ErpDocuments companyId={companyId} masters={masters} onError={onError}/>}
      {companyId && tab === 'Masters' && <ErpMasters masters={masters} onChanged={reload} onError={onError}/>}
      {companyId && tab === 'Reports' && <ErpReports companyId={companyId} onError={onError}/>}
    </div>
  )
}
