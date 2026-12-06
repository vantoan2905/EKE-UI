import { useEffect, useState } from 'react'
import { Bell, Check, ClipboardList, Plus, Trash2, X } from 'lucide-react'
import type { TranslationKey } from '../lib/i18n'
import { readWork, WORK_KEY, type WorkItem, type WorkStatus } from '../lib/work'

export type WorkView = 'tasks' | 'approvals' | 'notifications'
type Translator = (key: TranslationKey) => string
type Decision = 'approved' | 'rejected'
type Notice = { id: string; kind: 'task' | Decision; subject: string }
const DECISIONS_KEY = 'eke-ops-demo-approvals-v1'
const NOTICES_KEY = 'eke-ops-demo-notices-v1'
const requests: { id: string; title: TranslationKey }[] = [
  { id: 'release', title: 'Review Atlas release notes' },
  { id: 'access', title: 'Approve document access request' },
]
function readDecisions(): Record<string, Decision> {
  try { const raw = JSON.parse(localStorage.getItem(DECISIONS_KEY) || '{}'); if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}; return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, Decision] => requests.some(request => request.id === entry[0]) && (entry[1] === 'approved' || entry[1] === 'rejected'))) } catch { return {} }
}
function readNotices(): Notice[] {
  try { const raw: unknown = JSON.parse(localStorage.getItem(NOTICES_KEY) || '[]'); return Array.isArray(raw) ? raw.filter((n): n is Notice => n && typeof n.id === 'string' && typeof n.subject === 'string' && ['task', 'approved', 'rejected'].includes(n.kind)) : [] } catch { return [] }
}
export function WorkWorkspace({ view, t }: { view: WorkView; t: Translator }) {
  const [tasks, setTasks] = useState<WorkItem[]>(readWork)
  const [decisions, setDecisions] = useState<Record<string, Decision>>(readDecisions)
  const [notices, setNotices] = useState<Notice[]>(readNotices)
  const [title, setTitle] = useState('')
  const [saveError, setSaveError] = useState(false)
  useEffect(() => { try { localStorage.setItem(WORK_KEY, JSON.stringify(tasks)); localStorage.setItem(DECISIONS_KEY, JSON.stringify(decisions)); localStorage.setItem(NOTICES_KEY, JSON.stringify(notices)); setSaveError(false) } catch { setSaveError(true) } }, [tasks, decisions, notices])
  function notify(kind: Notice['kind'], subject: string) { setNotices(previous => [{ id: crypto.randomUUID(), kind, subject }, ...previous].slice(0, 100)) }
  function addTask(event: React.FormEvent) { event.preventDefault(); const trimmed = title.trim(); if (!trimmed) return; setTasks(previous => [{ id: crypto.randomUUID(), title: trimmed, status: 'todo' }, ...previous]); setTitle('') }
  function updateTask(task: WorkItem, status: WorkStatus) { if (status === 'done' && task.status !== 'done') notify('task', task.title); setTasks(previous => previous.map(item => item.id === task.id ? { ...item, status } : item)) }
  function decide(id: string, decision: Decision) { if (decisions[id]) return; setDecisions(previous => ({ ...previous, [id]: decision })); notify(decision, id) }
  const statuses: Record<WorkStatus, TranslationKey> = { todo: 'To do', in_progress: 'In progress', done: 'Done' }
  return <section className="work-workspace"><div className="welcome-kicker">{t('WORK')}</div><h1>{t(view === 'tasks' ? 'Tasks' : view === 'approvals' ? 'Approval queue' : 'Recent notifications')}</h1><p>{t(view === 'tasks' ? 'Organize demo work in this browser.' : view === 'approvals' ? 'Review sample requests locally.' : 'Demo data is stored locally and is shared within this browser.')}</p><div className="role-demo-notice">{t('Demo data is stored locally and is shared within this browser.')}</div>{saveError && <p className="work-error" role="alert">{t('Changes could not be saved in this browser.')}</p>}
    {view === 'tasks' && <><form className="work-add" onSubmit={addTask}><label className="sr-only" htmlFor="task-title">{t('Task title')}</label><input id="task-title" maxLength={100} placeholder={t('Enter a task title')} value={title} onChange={event => setTitle(event.target.value)}/><button type="submit" disabled={!title.trim()}><Plus size={16}/>{t('Add task')}</button></form><div className="work-list">{tasks.length === 0 && <p className="work-empty">{t('No tasks yet.')}</p>}{tasks.map(task => <article className="work-row" key={task.id}><ClipboardList size={17}/><span className="work-title">{task.title}</span><label className="sr-only" htmlFor={`task-${task.id}`}>{t('Task status')}: {task.title}</label><select id={`task-${task.id}`} value={task.status} onChange={event => updateTask(task, event.target.value as WorkStatus)}>{(Object.keys(statuses) as WorkStatus[]).map(status => <option key={status} value={status}>{t(statuses[status])}</option>)}</select><button className="work-icon-button" type="button" aria-label={`${t('Delete task')}: ${task.title}`} onClick={() => setTasks(previous => previous.filter(item => item.id !== task.id))}><Trash2 size={16}/></button></article>)}</div></>}
    {view === 'approvals' && <div className="work-list">{requests.map(request => <article className="approval-row" key={request.id}><div><strong>{t(request.title)}</strong><span>{t(decisions[request.id] === 'approved' ? 'Approved' : decisions[request.id] === 'rejected' ? 'Rejected' : 'Pending')}</span></div>{!decisions[request.id] && <div className="approval-actions"><button type="button" aria-label={`${t('Approve')}: ${t(request.title)}`} onClick={() => decide(request.id, 'approved')}><Check size={15}/>{t('Approve')}</button><button type="button" aria-label={`${t('Reject')}: ${t(request.title)}`} onClick={() => decide(request.id, 'rejected')}><X size={15}/>{t('Reject')}</button></div>}</article>)}</div>}
    {view === 'notifications' && <div className="work-list"><div className="notice-heading"><Bell size={17}/><span>{t('Recent notifications')}</span>{notices.length > 0 && <button type="button" onClick={() => setNotices([])}>{t('Clear notifications')}</button>}</div>{notices.length === 0 ? <p className="work-empty">{t('No notifications yet.')}</p> : notices.map(notice => <article className="notice-row" key={notice.id}><span>{t(notice.kind === 'task' ? 'Task completed' : notice.kind === 'approved' ? 'Request approved' : 'Request rejected')}</span><strong>{notice.kind === 'task' ? notice.subject : t(requests.find(request => request.id === notice.subject)?.title ?? 'Approval queue')}</strong></article>)}</div>}
  </section>
}
