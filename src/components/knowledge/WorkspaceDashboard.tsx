import { useEffect, useState } from 'react'
import { ArrowRight, FileText, MessageSquare, ScanText } from 'lucide-react'
import { knowledgeApi, type Identity } from '../../lib/knowledgeApi'
import type { TranslationKey } from '../../lib/i18n'
import type { WorkspacePage } from '../QuickNavigation'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'

export function WorkspaceDashboard({ identity, error, onNavigate, t }: {
  identity: Identity | null
  error: 'denied' | 'unavailable' | null
  onNavigate: (page: WorkspacePage) => void
  t: KnowledgeTranslator
}) {
  const [total, setTotal] = useState<number | null>(null)
  const [loadError, setLoadError] = useState<TranslationKey | null>(null)
  useEffect(() => {
    setTotal(null)
    setLoadError(null)
    if (!identity) return
    const request = new AbortController()
    void knowledgeApi.search({ query: '' }, 0, request.signal).then(result => {
      if (!request.signal.aborted) setTotal(result.total)
    }).catch(error => {
      if (!request.signal.aborted) setLoadError(knowledgeError(error))
    })
    return () => request.abort()
  }, [identity])
  return <section className="role-dashboard">
    <h1>{t('Workspace overview')}</h1>
    {!identity && <p role={error ? 'alert' : 'status'}>{t(error === 'denied'
      ? 'Your account needs an organization membership.'
      : error ? 'Unable to complete the request. Try again.' : 'Loading workspace…')}</p>}
    {identity && <>
      <p>{t('Role')} · {t(identity.role as TranslationKey)}</p>
      <div className="role-metrics">
        <article><span>{t('Accessible documents')}</span><strong>{total ?? '—'}</strong></article>
        <article><span>{t('Workspaces')}</span><strong>{identity.workspaces.length}</strong></article>
        <article><span>{t('Projects')}</span><strong>{identity.projects.length}</strong></article>
      </div>
      {loadError && <p role="alert">{t(loadError)}</p>}
      <section className="role-activity"><h2>{t('Workspaces')}</h2>
        {identity.workspaces.map(workspace => <div className="role-activity-item" key={workspace.id}><FileText size={15}/>{workspace.name}</div>)}
        {!identity.workspaces.length && <p>{t('No accessible workspaces.')}</p>}
      </section>
    </>}
    <section className="role-quick"><h2>{t('Quick actions')}</h2>
      <button type="button" onClick={() => onNavigate('chat')}><MessageSquare size={17}/>{t('Open chat')}<ArrowRight size={15}/></button>
      <button type="button" onClick={() => onNavigate('documents')}><FileText size={17}/>{t('Open documents')}<ArrowRight size={15}/></button>
      <button type="button" onClick={() => onNavigate('ocr')}><ScanText size={17}/>{t('OCR workspace')}<ArrowRight size={15}/></button>
    </section>
  </section>
}
