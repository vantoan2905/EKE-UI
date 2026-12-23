import { useCallback, useEffect, useState } from 'react'
import { erpApi, type Item, type Party, type Warehouse } from '../../lib/erpApi'

export type ErpMasters = { customers: Party[]; suppliers: Party[]; items: Item[]; warehouses: Warehouse[] }

const EMPTY: ErpMasters = { customers: [], suppliers: [], items: [], warehouses: [] }

/** Masters used by document forms and lists, reloaded after a master is added. */
export function useErpMasters(companyId: string, onError: (error: unknown) => void) {
  const [masters, setMasters] = useState<ErpMasters>(EMPTY)
  const reload = useCallback(async () => {
    if (!companyId) return
    try {
      const [customers, suppliers, items, warehouses] = await Promise.all([
        erpApi.parties('customers'), erpApi.parties('suppliers'), erpApi.items(), erpApi.warehouses(companyId),
      ])
      setMasters({ customers, suppliers, items, warehouses })
    } catch (error) { onError(error) }
  }, [companyId, onError])
  useEffect(() => { void reload() }, [reload])
  return { masters, reload }
}

export function nameOf(masters: ErpMasters, id: string | null) {
  if (!id) return ''
  const record = [...masters.customers, ...masters.suppliers, ...masters.warehouses].find(item => item.id === id)
    ?? masters.items.find(item => item.id === id)
  return record ? ('code' in record ? `${record.code} · ${record.name}` : record.name) : id
}
