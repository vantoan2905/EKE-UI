import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, FileText, FolderOpen, Layers3, MessageSquare, ScanText } from 'lucide-react'
import { knowledgeApi, type Identity, type LibraryDocument } from '../../lib/knowledgeApi'
import type { TranslationKey } from '../../lib/i18n'
import type { WorkspacePage } from '../QuickNavigation'
import { DocumentDetails } from './DocumentDetails'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'

export function WorkspaceDashboard({ identity, error, onNavigate, t }: {
  identity: Identity | null
  error: 'denied' | 'unavailable' | null
  onNavigate: (page: WorkspacePage) => void
  t: KnowledgeTranslator
}) {
  const [documentId, setDocumentId] = useState<string | null>(null)
  const [library, setLibrary] = useState<{total: number; documents: LibraryDocument[]} | null>(null)
  const [selection, setSelection] = useState<'documents' | 'workspaces' | 'projects'>('documents')
  const [loadError, setLoadError] = useState<TranslationKey | null>(null)
  useEffect(() => {
    setLibrary(null)
    setLoadError(null)
    if (!identity) return
    const request = new AbortController()
    void knowledgeApi.search({ query: '' }, 0, request.signal).then(result => {
      if (!request.signal.aborted) setLibrary(result)
    }).catch(error => {
      if (!request.signal.aborted) setLoadError(knowledgeError(error))
    })
    return () => request.abort()
  }, [identity])
  const metrics = [
    { id: 'documents', label: 'Accessible documents', value: library?.total ?? '—', Icon: FileText },
    { id: 'workspaces', label: 'Workspaces', value: identity?.workspaces.length, Icon: Layers3 },
    { id: 'projects', label: 'Projects', value: identity?.projects.length, Icon: FolderOpen },
  ] as const
  const selected = metrics.find(metric => metric.id === selection)!
  const entries = selection === 'projects' ? identity?.projects : identity?.workspaces.map(workspace => workspace.name)

  if (documentId && identity) return <DocumentDetails selection={{ documentId }} identity={identity}
    backLabel="Workspace overview" onBack={() => setDocumentId(null)} t={t}/>

  return <section className="role-dashboard">
    <div className="overview-heading">
      <h1>{t('Workspace overview')}</h1>
      <button onClick={() => onNavigate('documents')}>{t('Open documents')}<ArrowUpRight size={16}/></button>
    </div>
    {!identity && <p role={error ? 'alert' : 'status'}>{t(error === 'denied'
      ? 'Your account needs an organization membership.'
      : error ? 'Unable to complete the request. Try again.' : 'Loading workspace…')}</p>}
    <div className="overview-layout">
      <div className="overview-primary">
        {identity && <div className="role-metrics">
          {metrics.map(({ id, label, value, Icon }) => <button key={id} aria-pressed={selection === id}
            onClick={() => setSelection(id)}>
            <span className="metric-icon"><Icon size={19}/></span>
            <strong>{value}</strong><span>{t(label)}</span>
          </button>)}
        </div>}
        {identity && <section className="overview-records glass-panel">
          <h2><selected.Icon size={19}/>{t(selected.label)}</h2>
          {selection === 'documents' ? loadError ? <p role="alert">{t(loadError)}</p> : !library
            ? <p role="status">{t('Loading document…')}</p>
            : !library.documents.length ? <p>{t('No accessible documents found.')}</p>
            : <table><thead><tr><th>{t('Document')}</th><th>{t('Document type')}</th><th>{t('Version')}</th></tr></thead>
              <tbody>{library.documents.map(doc => <tr key={doc.id}><td><button className="record-link" onClick={() => setDocumentId(doc.id)}><FileText size={15}/>{doc.title}</button></td><td>{doc.document_type}</td><td>v{doc.version}</td></tr>)}</tbody></table>
            : entries?.length ? <ul>{entries.map((name, index) => <li key={index}><selected.Icon size={15}/>{name}</li>)}</ul>
            : <p>{t(selection === 'projects' ? 'No accessible projects.' : 'No accessible workspaces.')}</p>}
        </section>}
      </div>
      <aside className="overview-tools">
        <section className="role-quick glass-panel"><h2>{t('Quick actions')}</h2>
          <button onClick={() => onNavigate('chat')}><MessageSquare/>{t('Open chat')}<ArrowRight/></button>
          <button onClick={() => onNavigate('ocr')}><ScanText/>{t('OCR workspace')}<ArrowRight/></button>
        </section>
        {identity && <section className="overview-membership glass-panel"><h2>{t('Profile')}</h2>
          <dl><dt>{t('Role')}</dt><dd>{t(identity.role as TranslationKey)}</dd>
            <dt>{t('Departments')}</dt><dd>{identity.departments.join(', ') || '—'}</dd></dl>
        </section>}
      </aside>
    </div>
  </section>
}
