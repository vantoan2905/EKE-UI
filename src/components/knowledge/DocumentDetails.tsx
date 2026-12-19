import { useEffect, useState, type FormEvent } from 'react'
import { knowledgeApi, splitList, type Identity, type LibraryDocument, type Version, type VersionSummary } from '../../lib/knowledgeApi'
import type { OcrSourceLocation } from '../ocrSourceLocation'
import type { TranslationKey } from '../../lib/i18n'
import { DocumentPreview } from './DocumentPreview'
import { VersionEditor } from './VersionEditor'
import { VersionComparison } from './VersionComparison'
import { DocumentChat } from './DocumentChat'
import { DocumentAccessPanel } from './DocumentAccessPanel'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'

export type DocumentSelection = { documentId: string; versionId?: string; location?: OcrSourceLocation; openChat?: boolean }

export function DocumentDetails({ selection, identity, onBack, t }: {
  selection: DocumentSelection; identity: Identity; onBack: () => void; t: KnowledgeTranslator
}) {
  const [document, setDocument] = useState<LibraryDocument | null>(null)
  const [versions, setVersions] = useState<VersionSummary[]>([])
  const [selected, setSelected] = useState(selection.versionId ?? '')
  const [current, setCurrent] = useState<Version | null>(null)
  const [location, setLocation] = useState<OcrSourceLocation | null>(selection.location ?? null)
  const [tab, setTab] = useState<'content' | 'chat' | 'compare' | 'access' | 'metadata'>('content')
  const [tick, setTick] = useState(0)
  const [error, setError] = useState<TranslationKey | null>(null)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const id = selection.documentId

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([knowledgeApi.document(id, controller.signal), knowledgeApi.versions(id, controller.signal)])
      .then(([doc, history]) => {
        if (controller.signal.aborted) return
        setDocument(doc); setVersions(history)
        setSelected(previous => history.some(item => item.id === previous) ? previous
          : doc.current_version_id || doc.latest_version_id || history[0]?.id || '')
      }).catch(error => { if (!controller.signal.aborted) { setDocument(null); setCurrent(null); setError(knowledgeError(error)) } })
    return () => controller.abort()
  }, [id, tick])

  useEffect(() => {
    if (!selected) { setCurrent(null); return }
    const controller = new AbortController()
    void knowledgeApi.version(id, selected, controller.signal).then(result => {
      if (!controller.signal.aborted) setCurrent(result)
    }).catch(error => { if (!controller.signal.aborted) { setCurrent(null); setError(knowledgeError(error)) } })
    return () => controller.abort()
  }, [id, selected, tick])

  useEffect(() => {
    if (current?.status !== 'queued' && current?.status !== 'processing') return
    const timer = window.setTimeout(() => setTick(value => value + 1), 2000)
    return () => window.clearTimeout(timer)
  }, [current, tick])

  function choose(versionId: string) { setSelected(versionId); setCurrent(null); setLocation(null); setTab('content'); setError(null) }
  function updated(version: Version) {
    setSelected(version.id); setCurrent(version); setTick(value => value + 1); setLocation(null)
    if (selection.openChat && version.status === 'ready') setTab('chat')
  }
  async function createVersion(event: FormEvent) {
    event.preventDefault()
    if (!uploadFile || busy) return
    setBusy(true); setError(null)
    try {
      const job = await knowledgeApi.newVersion(id, uploadFile, true)
      choose(job.version_id); setUploadFile(null); setTick(value => value + 1)
    } catch (error) { setError(knowledgeError(error)) } finally { setBusy(false) }
  }
  async function retry() {
    if (!current?.job_id || busy) return
    setBusy(true)
    try { await knowledgeApi.retry(id, current.job_id); setTick(value => value + 1) }
    catch (error) { setError(knowledgeError(error)) } finally { setBusy(false) }
  }
  async function archive() {
    if (!window.confirm(t('Archive this document?'))) return
    try { await knowledgeApi.archive(id); onBack() } catch (error) { setError(knowledgeError(error)) }
  }

  return <section className="knowledge-details">
    <div className="knowledge-heading"><button className="knowledge-button" onClick={onBack} type="button">{t('Back to library')}</button><h1>{document?.title ?? t('Document details')}</h1></div>
    {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
    {document && <>
      <div className="knowledge-controls">
        <span>{document.document_type} · {document.classification}</span>
        {document.can_write && <><button className="knowledge-button" type="button" onClick={() => setTab('metadata')}>{t('Edit metadata')}</button>
          <button className="knowledge-button" type="button" onClick={() => void archive()}>{t('Archive document')}</button></>}
        {document.can_manage_access && <button className="knowledge-button" type="button" onClick={() => setTab('access')}>{t('Document permissions')}</button>}
      </div>
      <div className="knowledge-card knowledge-history">
        <h2>{t('Version history')}</h2>
        <div className="knowledge-controls">{versions.map(item => <button key={item.id} type="button" className="knowledge-button"
          aria-pressed={selected === item.id} onClick={() => choose(item.id)}>v{item.number} · {t(item.status as TranslationKey)}</button>)}</div>
        {current && <div className="knowledge-controls">
          <small>{t('Created at')} {new Date(current.created_at).toLocaleString()}</small>
          <small>{t('Author')} {current.author_user_id}</small>
          {current.parent_id && <small>{t('Parent version')} {versions.find(item => item.id === current.parent_id)?.number ?? '—'}</small>}
        </div>}
        {document.can_write && <form className="knowledge-controls" onSubmit={createVersion}>
          <label>{t('New version file')}<input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" onChange={event => setUploadFile(event.target.files?.[0] ?? null)}/></label>
          <button className="knowledge-button" type="submit" disabled={!uploadFile || busy}>{t('Create version')}</button>
        </form>}
      </div>
      {tab === 'access' && <DocumentAccessPanel documentId={id} identity={identity} t={t} onSaved={() => setTick(value => value + 1)}/>}
      {tab === 'metadata' && <form className="knowledge-form knowledge-card" onSubmit={async event => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        try {
          setDocument(await knowledgeApi.update(id, { title: String(form.get('title')), document_type: String(form.get('type')), tags: splitList(String(form.get('tags'))) }))
          setTab('content')
        } catch (error) { setError(knowledgeError(error)) }
      }}>
        <label>{t('Title')}<input name="title" defaultValue={document.title} required/></label>
        <label>{t('Document type')}<input name="type" defaultValue={document.document_type} required/></label>
        <label>{t('Tags')}<input name="tags" defaultValue={document.tags.join(', ')}/></label>
        <button className="ocr-primary" type="submit">{t('Save metadata')}</button>
      </form>}
      {current && <>
        <div className="knowledge-tabs" role="group" aria-label={t('Document details')}>
          <button className="knowledge-button" aria-pressed={tab === 'content'} onClick={() => setTab('content')}>{t('View document')}</button>
          <button className="knowledge-button" aria-pressed={tab === 'chat'} disabled={current.status !== 'ready'} onClick={() => setTab('chat')}>{t('Chat with PDF')}</button>
          <button className="knowledge-button" aria-pressed={tab === 'compare'} disabled={versions.length < 2} onClick={() => setTab('compare')}>{t('Compare versions')}</button>
        </div>
        {current.status === 'failed' && current.can_write && <button className="knowledge-button" type="button" disabled={busy} onClick={() => void retry()}>{t('Retry processing')}</button>}
        {['content', 'chat', 'compare'].includes(tab) && <div className="knowledge-document-grid">
          <DocumentPreview key={current.id} version={current} location={location} clearLocation={() => setLocation(null)} t={t}/>
          {tab === 'content' && <VersionEditor key={`${current.id}:${current.revision}:${current.status}`} version={current} onUpdated={updated} locate={setLocation} t={t}/>}
          {tab === 'chat' && <DocumentChat key={current.id} version={current} onCitation={citation => setLocation(citation.source_locations[0] ?? null)} t={t}/>}
          {tab === 'compare' && <VersionComparison key={current.id} current={current} versions={versions} t={t}/>}
        </div>}
      </>}
      {!current && !error && <p role="status">{t('Loading document…')}</p>}
    </>}
  </section>
}
