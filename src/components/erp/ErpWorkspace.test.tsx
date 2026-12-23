// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { erpApi, ErpApiError, type ErpDocument } from '../../lib/erpApi'
import { ErpWorkspace } from './ErpWorkspace'

const company = { id: 'co', name: 'Acme', abbr: 'AC', currency: 'USD', default_warehouse_id: 'stores' }
const document = (fields: Partial<ErpDocument>): ErpDocument => ({
  id: 'so-1', doctype: 'sales-order', name: 'SO-2026-00001', docstatus: 0, status: 'Draft', company_id: 'co',
  party_type: 'Customer', party_id: 'cust', posting_date: '2026-03-01', due_date: null,
  grand_total: '100.00', outstanding_amount: '0.00', modified_at: null, tax_rate: '0', net_total: '100.00',
  tax_total: '0.00', payment_type: null, paid_amount: '0', account_id: null, stock_entry_type: null,
  amended_from: null, remarks: '',
  lines: [{ id: 'l1', idx: 1, item_id: 'widget', qty: '2.000000', rate: '50.000000', amount: '100.00', warehouse_id: null,
    target_warehouse_id: null, source_document_id: null, source_line_id: null, fulfilled_qty: '0', billed_qty: '0' }],
  ...fields,
})

beforeEach(() => {
  vi.spyOn(erpApi, 'companies').mockResolvedValue([company])
  vi.spyOn(erpApi, 'parties').mockImplementation(async kind => kind === 'customers'
    ? [{ id: 'cust', party_type: 'Customer', name: 'Contoso', party_group: '', tax_id: '', email: '', disabled: false }]
    : [])
  vi.spyOn(erpApi, 'items').mockResolvedValue([{ id: 'widget', code: 'W', name: 'Widget', item_group: '', uom: 'Nos',
    is_stock_item: true, selling_rate: '50', buying_rate: '30', disabled: false }])
  vi.spyOn(erpApi, 'warehouses').mockResolvedValue([{ id: 'stores', company_id: 'co', name: 'Stores - AC', disabled: false }])
  vi.spyOn(erpApi, 'documents').mockResolvedValue([])
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('saves a sales order draft, submits it and creates the delivery note', async () => {
  const user = userEvent.setup()
  const create = vi.spyOn(erpApi, 'createDocument').mockResolvedValue(document({}))
  const act = vi.spyOn(erpApi, 'act').mockResolvedValue(document({ docstatus: 1, status: 'To Deliver and Bill' }))
  const make = vi.spyOn(erpApi, 'make').mockResolvedValue(document({ id: 'dn-1', doctype: 'delivery-note', name: 'DN-2026-00001' }))
  render(<ErpWorkspace/>)

  await user.click(await screen.findByRole('button', { name: 'New Sales Order' }))
  const form = screen.getByRole('form', { name: 'New Sales Order' })
  await user.selectOptions(within(form).getByLabelText('Customer'), 'cust')
  await user.selectOptions(within(form).getByLabelText('Item 1'), 'widget')
  await user.clear(within(form).getByLabelText('Quantity 1'))
  await user.type(within(form).getByLabelText('Quantity 1'), '2')
  await user.click(within(form).getByRole('button', { name: 'Save draft' }))
  expect(create).toHaveBeenCalledWith('sales-order', expect.objectContaining({
    company_id: 'co', party_id: 'cust', lines: [expect.objectContaining({ item_id: 'widget', qty: '2' })],
  }))

  const view = await screen.findByRole('region', { name: 'SO-2026-00001' })
  expect(within(view).getByText('W · Widget')).toBeTruthy()
  await user.click(within(view).getByRole('button', { name: 'Submit' }))
  expect(act).toHaveBeenCalledWith('sales-order', 'so-1', 'submit')
  await user.click(await screen.findByRole('button', { name: 'Create Delivery Note' }))
  expect(make).toHaveBeenCalledWith('sales-order', 'so-1', 'delivery-note')
  expect(await screen.findByRole('region', { name: 'DN-2026-00001' })).toBeTruthy()
})

it('shows statement totals and rows for reports', async () => {
  const user = userEvent.setup()
  vi.spyOn(erpApi, 'report').mockResolvedValue({
    from_date: '2026-01-01', to_date: '2026-03-01', income: '200.00', expense: '120.00', net_profit: '80.00',
    lines: [{ account_id: 'a', account: 'Sales - AC', root_type: 'Income', amount: '200.00' }],
  })
  render(<ErpWorkspace/>)
  await user.click(await screen.findByRole('button', { name: 'Reports' }))
  await user.selectOptions(screen.getByLabelText('Report'), 'profit-and-loss')
  expect(await screen.findByText('80.00')).toBeTruthy()
  expect(screen.getByText('Sales - AC')).toBeTruthy()
  expect(screen.queryByText('account id')).toBeNull()
})

it('explains a missing ERP role', async () => {
  vi.mocked(erpApi.companies).mockRejectedValue(new ErpApiError(403, 'ERP operation denied'))
  render(<ErpWorkspace/>)
  expect((await screen.findByRole('alert')).textContent).toBe('Your role does not allow this ERP operation.')
})
