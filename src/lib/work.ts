/** Local-only work items for the ERP demonstration. */
export type WorkStatus = 'todo' | 'in_progress' | 'done'
export type WorkItem = { id: string; title: string; status: WorkStatus }
export const WORK_KEY = 'eke-ops-demo-work-v1'
export function readWork(): WorkItem[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(WORK_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter((item): item is WorkItem => !!item && typeof item.id === 'string' && typeof item.title === 'string' && ['todo', 'in_progress', 'done'].includes(item.status))
  } catch { return [] }
}
