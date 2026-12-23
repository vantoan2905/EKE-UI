export type PartyKind = 'customers' | 'suppliers'

export type DoctypeInfo = {
  slug: string
  title: string
  module: 'Selling' | 'Buying' | 'Stock' | 'Accounts'
  party: PartyKind | null
  /** Documents that can be made from a submitted one, as in ERPNext's "Create" menu. */
  next: string[]
}

export const DOCTYPES: DoctypeInfo[] = [
  { slug: 'quotation', title: 'Quotation', module: 'Selling', party: 'customers', next: ['sales-order'] },
  { slug: 'sales-order', title: 'Sales Order', module: 'Selling', party: 'customers', next: ['delivery-note', 'sales-invoice'] },
  { slug: 'delivery-note', title: 'Delivery Note', module: 'Stock', party: 'customers', next: [] },
  { slug: 'sales-invoice', title: 'Sales Invoice', module: 'Accounts', party: 'customers', next: ['payment-entry'] },
  { slug: 'purchase-order', title: 'Purchase Order', module: 'Buying', party: 'suppliers', next: ['purchase-receipt', 'purchase-invoice'] },
  { slug: 'purchase-receipt', title: 'Purchase Receipt', module: 'Stock', party: 'suppliers', next: [] },
  { slug: 'purchase-invoice', title: 'Purchase Invoice', module: 'Accounts', party: 'suppliers', next: ['payment-entry'] },
  { slug: 'stock-entry', title: 'Stock Entry', module: 'Stock', party: null, next: [] },
  { slug: 'payment-entry', title: 'Payment Entry', module: 'Accounts', party: null, next: [] },
]

export const doctype = (slug: string) => DOCTYPES.find(item => item.slug === slug) ?? DOCTYPES[0]

export const REPORTS = [
  { slug: 'trial-balance', title: 'Trial Balance' },
  { slug: 'profit-and-loss', title: 'Profit and Loss' },
  { slug: 'balance-sheet', title: 'Balance Sheet' },
  { slug: 'general-ledger', title: 'General Ledger' },
  { slug: 'accounts-receivable', title: 'Accounts Receivable' },
  { slug: 'accounts-payable', title: 'Accounts Payable' },
  { slug: 'stock-balance', title: 'Stock Balance' },
  { slug: 'stock-ledger', title: 'Stock Ledger' },
] as const

export function errorMessage(error: unknown) {
  if (error instanceof Error && 'status' in error) {
    const status = (error as { status: number }).status
    if (status === 401) return 'Your session has expired. Sign in again.'
    if (status === 403) return 'Your role does not allow this ERP operation.'
  }
  return error instanceof Error && error.message ? error.message : 'Unable to complete the request.'
}
