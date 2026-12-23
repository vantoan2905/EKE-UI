import { API_BASE_URL, TOKEN_KEY } from './auth'

/** Amounts and quantities arrive as decimal strings so no precision is lost. */
export type Decimal = string

export type Company = { id: string; name: string; abbr: string; currency: string; default_warehouse_id: string | null }
export type LedgerAccount = { id: string; name: string; root_type: string; account_type: string; is_group: boolean; role: string | null; parent_id: string | null }
export type Party = { id: string; party_type: 'Customer' | 'Supplier'; name: string; party_group: string; tax_id: string; email: string; disabled: boolean }
export type Item = {
  id: string; code: string; name: string; item_group: string; uom: string; is_stock_item: boolean
  selling_rate: Decimal; buying_rate: Decimal; disabled: boolean
}
export type Warehouse = { id: string; company_id: string; name: string; disabled: boolean }
export type DocumentLine = {
  id: string; idx: number; item_id: string | null; qty: Decimal; rate: Decimal | null; amount: Decimal
  warehouse_id: string | null; target_warehouse_id: string | null
  source_document_id: string | null; source_line_id: string | null; fulfilled_qty: Decimal; billed_qty: Decimal
}
export type DocumentSummary = {
  id: string; doctype: string; name: string; docstatus: 0 | 1 | 2; status: string; company_id: string
  party_type: string | null; party_id: string | null; posting_date: string; due_date: string | null
  grand_total: Decimal; outstanding_amount: Decimal; modified_at: string | null
}
export type ErpDocument = DocumentSummary & {
  tax_rate: Decimal; net_total: Decimal; tax_total: Decimal; payment_type: 'Receive' | 'Pay' | null
  paid_amount: Decimal; account_id: string | null; stock_entry_type: string | null
  amended_from: string | null; remarks: string; lines: DocumentLine[]
}
export type LineInput = Partial<Pick<DocumentLine, 'item_id' | 'qty' | 'rate' | 'amount' | 'warehouse_id' | 'target_warehouse_id' | 'source_document_id' | 'source_line_id'>>
export type DocumentInput = {
  company_id: string; party_id?: string | null; posting_date?: string | null; due_date?: string | null
  tax_rate?: Decimal; payment_type?: 'Receive' | 'Pay' | null; paid_amount?: Decimal
  account_id?: string | null; stock_entry_type?: string | null; remarks?: string; lines: LineInput[]
}
export type PartyInput = Pick<Party, 'name'> & Partial<Pick<Party, 'party_group' | 'tax_id' | 'email' | 'disabled'>>
export type ItemInput = Pick<Item, 'code' | 'name'> & Partial<Omit<Item, 'id' | 'code' | 'name'>>
export type ReportRow = Record<string, string | number | boolean | null>
export type Statement = Record<string, Decimal | string | ReportRow[]> & { lines: ReportRow[] }

export class ErpApiError extends Error {
  constructor(public status: number, public detail?: string) { super(detail || `ERP request failed (${status})`) }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = sessionStorage.getItem(TOKEN_KEY)
  if (!token) throw new ErpApiError(401)
  const headers = new Headers(options.headers)
  headers.set('Authorization', `Bearer ${token}`)
  if (options.body) headers.set('Content-Type', 'application/json')
  const result = await fetch(`${API_BASE_URL}/erp${path}`, { ...options, headers })
  if (!result.ok) {
    let detail: string | undefined
    try {
      const payload = await result.json()
      if (typeof payload?.detail === 'string') detail = payload.detail
    } catch { /* The status alone describes the failure. */ }
    throw new ErpApiError(result.status, detail)
  }
  return result.status === 204 ? undefined as T : await result.json() as T
}

const id = encodeURIComponent
const post = (body?: unknown): RequestInit => ({ method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })
const put = (body: unknown): RequestInit => ({ method: 'PUT', body: JSON.stringify(body) })
const query = (values: Record<string, string | undefined>) => {
  const params = new URLSearchParams(Object.entries(values).filter((entry): entry is [string, string] => Boolean(entry[1])))
  return params.size ? `?${params}` : ''
}
const doc = (doctype: string, documentId?: string) => `/documents/${id(doctype)}${documentId ? `/${id(documentId)}` : ''}`

export const erpApi = {
  companies: () => request<Company[]>('/companies'),
  createCompany: (body: { name: string; abbr: string; currency?: string }) => request<Company>('/companies', post(body)),
  accounts: (companyId: string) => request<LedgerAccount[]>(`/companies/${id(companyId)}/accounts`),
  parties: (kind: 'customers' | 'suppliers') => request<Party[]>(`/${kind}`),
  createParty: (kind: 'customers' | 'suppliers', body: PartyInput) => request<Party>(`/${kind}`, post(body)),
  items: () => request<Item[]>('/items'),
  createItem: (body: ItemInput) => request<Item>('/items', post(body)),
  warehouses: (companyId: string) => request<Warehouse[]>(`/warehouses${query({ company_id: companyId })}`),
  documents: (doctype: string, companyId: string) => request<DocumentSummary[]>(`${doc(doctype)}${query({ company_id: companyId })}`),
  document: (doctype: string, documentId: string) => request<ErpDocument>(doc(doctype, documentId)),
  createDocument: (doctype: string, body: DocumentInput) => request<ErpDocument>(doc(doctype), post(body)),
  updateDocument: (doctype: string, documentId: string, body: DocumentInput) => request<ErpDocument>(doc(doctype, documentId), put(body)),
  deleteDocument: (doctype: string, documentId: string) => request<void>(doc(doctype, documentId), { method: 'DELETE' }),
  act: (doctype: string, documentId: string, action: 'submit' | 'cancel' | 'amend') =>
    request<ErpDocument>(`${doc(doctype, documentId)}/${action}`, post()),
  make: (doctype: string, documentId: string, target: string) =>
    request<ErpDocument>(`${doc(doctype, documentId)}/make/${id(target)}`, post()),
  report: <T = ReportRow[] | Statement>(report: string, companyId: string) =>
    request<T>(`/reports/${id(report)}${query({ company_id: companyId })}`),
}
