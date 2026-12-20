import { useEffect, useState, type FormEvent } from 'react'
import { knowledgeApi, splitList, type Identity, type LibraryDocument, type Version, type VersionSummary } from '../../lib/knowledgeApi'
import { ArrowLeft, History, ScanText } from 'lucide-react'
import { StudioSplit, useReader, type ReaderSnapshot } from '../StudioSplit'
import type { OcrSourceLocation } from '../ocrSourceLocation'
import type { TranslationKey } from '../../lib/i18n'
import { DocumentPreview } from './DocumentPreview'
import { VersionEditor } from './VersionEditor'
import { VersionComparison } from './VersionComparison'
import { DocumentChat } from './DocumentChat'
import { DocumentAccessPanel } from './DocumentAccessPanel'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'

export type DocumentSelection = { documentId: string; versionId?: string; location?: OcrSourceLocation; openChat?: boolean; reader?: ReaderSnapshot; quote?: string }

export function DocumentDetails({ selection, identity, onBack, backLabel, t }: {
  selection: DocumentSelection; identity: Identity; onBack: () => void; backLabel?: TranslationKey; t: KnowledgeTranslator
}) {
  const [document, setDocument] = useState<LibraryDocument | null>(null)
  const [versions, setVersions] = useState<VersionSummary[]>([])
  const [selected, setSelected] = useState(selection.versionId ?? '')
  const [current, setCurrent] = useState<Version | null>(null)
  const reader = useReader(selection.reader ?? { source: {
    location: selection.location,
    text: !selection.location && selection.quote ? { markdown: selection.quote, quote: selection.quote } : undefined,
  } })
  const [historyOpen, setHistoryOpen] = useState(false)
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
        setSelected(previous => previous || doc.current_version_id || history[0]?.id || '')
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

  function choose(versionId: string) {
    if (versionId === selected && current) { setHistoryOpen(false); return }
    reader.locate(null)
    reader.position.current = undefined
    reader.setPane('results')
    setSelected(versionId)
    setCurrent(null)
    if (tab !== 'compare') setTab('content')
    setHistoryOpen(false)
    setError(null)
  }
  function updated(version: Version) {
    if (version.id !== selected) choose(version.id)
    setCurrent(version)
    setTick(value => value + 1)
    reader.setPane('results')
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
  async function rerun() {
    if (!current?.filename || busy || !window.confirm(t('Run OCR on this file as a new revision?'))) return
    setBusy(true)
    setError(null)
    try {
      const file = await knowledgeApi.file(id, current.id)
      const original = new File([file], current.filename, { type: file.type })
      const engine = ['legacy', 'mock'].includes(current.engine) ? undefined : current.engine
      const job = await knowledgeApi.newVersion(id, original, true, engine)
      choose(job.version_id)
      setTick(value => value + 1)
    } catch (error) { setError(knowledgeError(error)) } finally { setBusy(false) }
  }
  async function retry() {
    if (!current?.job_id || busy) return
    setBusy(true)
    try { await knowledgeApi.retry(id, current.job_id); setTick(value => value + 1) }
    catch (error) { setError(knowledgeError(error)) } finally { setBusy(false) }
  }
  return <section className="knowledge-details">
    <div className="knowledge-heading">
      <button className="knowledge-button" onClick={onBack} type="button"><ArrowLeft size={15}/>{t(backLabel ?? 'Back to library')}</button>
      <h1>{document?.title ?? t('Document details')}</h1>
      {document && <button className="knowledge-button" type="button" aria-expanded={historyOpen}
        onClick={() => setHistoryOpen(!historyOpen)}><History size={15}/>{t('Version history')}</button>}
    </div>
    {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
    {document && <>
      {historyOpen && <div className="knowledge-card knowledge-history">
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
      </div>}
      <div className="knowledge-tabs" role="group" aria-label={t('Document details')}>
        <select aria-label={t('Version')} value={selected} disabled={busy} onChange={event => choose(event.target.value)}>
          {versions.map(item => <option key={item.id} value={item.id}>v{item.number} · {t(item.status as TranslationKey)}</option>)}
        </select>
        <button className="knowledge-button" aria-pressed={tab === 'content'}
          onClick={() => { setTab('content'); reader.setPane('results') }}>{t('OCR result')}</button>
        <button className="knowledge-button" aria-pressed={tab === 'chat'} disabled={current?.status !== 'ready'}
          onClick={() => { setTab('chat'); reader.setPane('results') }}>{t('Chat with PDF')}</button>
        <button className="knowledge-button" aria-pressed={tab === 'compare'} disabled={versions.length < 2}
          onClick={() => setTab('compare')}>{t('Compare versions')}</button>
        {document.can_write && <button className="knowledge-button" aria-pressed={tab === 'metadata'} type="button" onClick={() => setTab('metadata')}>{t('Edit metadata')}</button>}
        {document.can_manage_access && <button className="knowledge-button" aria-pressed={tab === 'access'} type="button" onClick={() => setTab('access')}>{t('Document permissions')}</button>}
        {current?.filename && current.can_write && current.status === 'ready' &&
          <button className="ocr-primary" disabled={busy} onClick={() => void rerun()}><ScanText size={15}/>{t('Run OCR')}</button>}
      </div>
      {tab === 'access' && <DocumentAccessPanel documentId={id} title={document.title} identity={identity} t={t} onSaved={() => setTick(value => value + 1)}/>}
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
        {current.status === 'failed' && current.can_write && <button className="knowledge-button" type="button" disabled={busy} onClick={() => void retry()}>{t('Retry processing')}</button>}
        {tab === 'compare' && <VersionComparison key={current.id} current={current} versions={versions} t={t}/>}
        <div className="studio-reader" hidden={tab !== 'content' && tab !== 'chat'}>
          <StudioSplit reader={reader} t={t} original={<DocumentPreview key={current.id} version={current} reader={reader} t={t}/>}>
            <div hidden={tab !== 'content'} className="studio-tab">
              <VersionEditor key={`${current.id}:${current.status === 'review' || current.status === 'ready' ? 'content' : current.status}`} version={current} onUpdated={updated} reader={reader} t={t}/>
            </div>
            {current.status === 'ready' && <div hidden={tab !== 'chat'} className="studio-tab">
              <DocumentChat key={current.id} version={current} t={t} onCitation={(citation, label) => {
                const location = citation.source_locations[0]
                reader.open({ label, location, text: !location && citation.quote
                  ? { markdown: current.markdown, quote: citation.quote } : undefined })
              }}/>
            </div>}
          </StudioSplit>
        </div>
      </>}
      {!current && !error && <p role="status">{t(selected || versions.length
        ? 'Loading document…' : 'Original file is unavailable for this revision.')}</p>}
    </>}
  </section>
}
