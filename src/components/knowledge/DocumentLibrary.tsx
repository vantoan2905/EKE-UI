import { Archive, Ellipsis, FileText, Search, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { knowledgeApi, type LibraryDocument, type LibraryFilters } from '../../lib/knowledgeApi'
import type { TranslationKey } from '../../lib/i18n'
import { useKnowledgeIdentity } from './useKnowledgeIdentity'
import { DocumentUpload, type LibraryUpload } from './DocumentUpload'
import { DocumentDetails, type DocumentSelection } from './DocumentDetails'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'

export function DocumentLibrary({ initialUpload, onBackToChat, t }: {
  initialUpload?: LibraryUpload | null
  onBackToChat: () => void; t: KnowledgeTranslator
}) {
  const { identity, error: identityError } = useKnowledgeIdentity()
  const [selection, setSelection] = useState<DocumentSelection | null>(null)
  const [showUpload, setShowUpload] = useState(Boolean(initialUpload))
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState<LibraryFilters>({ query: '' })
  const [format, setFormat] = useState('')
  const [checked, setChecked] = useState<string[]>([])
  const [menu, setMenu] = useState('')
  const [busy, setBusy] = useState(false)
  const [type, setType] = useState('')
  const [tag, setTag] = useState('')
  const [workspace, setWorkspace] = useState('')
  const [offset, setOffset] = useState(0)
  const [page, setPage] = useState<{ documents: LibraryDocument[]; total: number } | null>(null)
  const [error, setError] = useState<TranslationKey | null>(null)
  useEffect(() => {
    if (!identity || selection) return
    const controller = new AbortController()
    setError(null)
    setChecked([])
    setMenu('')
    setPage(null)
    void knowledgeApi.search(search, offset, controller.signal).then(result => {
      if (!controller.signal.aborted) setPage(result)
    }).catch(error => { if (!controller.signal.aborted) setError(knowledgeError(error)) })
    return () => controller.abort()
  }, [identity, selection, search, offset])

  async function archive(ids: string[]) {
    if (busy || !ids.length) return
    const titles = page?.documents.filter(item => ids.includes(item.id)).map(item => item.title)
    if (!window.confirm([t('Archive selected documents?'), ...(titles ?? [])].join('\n'))) return
    setBusy(true)
    const results = await Promise.allSettled(ids.map(id => knowledgeApi.archive(id)))
    const archived = ids.filter((_, index) => results[index].status === 'fulfilled')
    const failed = results.find(result => result.status === 'rejected')
    setBusy(false)
    setMenu('')
    if (failed) {
      setError(knowledgeError(failed.reason))
      setChecked(ids.filter(id => !archived.includes(id)))
      setPage(previous => previous && ({
        documents: previous.documents.filter(item => !archived.includes(item.id)),
        total: previous.total - archived.length,
      }))
    } else {
      if (offset && page?.documents.length === ids.length) setOffset(offset - 25)
      setSearch(previous => ({ ...previous }))
    }
  }
  const writable = page?.documents.filter(item => item.can_write).map(item => item.id) ?? []
  if (selection && identity) return <DocumentDetails key={selection.documentId} selection={selection}
    identity={identity} onBack={() => { setSelection(null); setShowUpload(false) }} t={t}/>
  return <section className="knowledge-workspace">
    <div className="knowledge-heading"><h1>{t('Document Library')}</h1>
      <button className="knowledge-button" type="button" onClick={onBackToChat}>{t('Back to chat')}</button>
      {identity?.capabilities.includes('document:ingest') && <button className="ocr-primary" type="button" onClick={() => setShowUpload(value => !value)}><Upload size={15}/>{t('Upload document')}</button>}
    </div>
    {identityError && <p role="alert" className="knowledge-error">{t(identityError === 'denied'
      ? 'Your account needs an organization membership.' : 'Unable to complete the request. Try again.')}</p>}
    {!identity && !identityError && <p role="status">{t('Loading document…')}</p>}
    {identity && <>
      {showUpload && identity.capabilities.includes('document:ingest') && <DocumentUpload identity={identity} initial={initialUpload}
        t={t} onCreated={(job, reader) => { setShowUpload(false); setSelection({ documentId: job.document_id, versionId: job.version_id, openChat: initialUpload?.openChat, reader }) }}/>}
      <form className="knowledge-controls studio-filters" onSubmit={event => {
        event.preventDefault()
        setOffset(0)
        setSearch({ query: query.trim(), document_type: type.trim(), media_type: format || undefined, tag: tag.trim(), workspace_id: workspace })
      }}>
        <fieldset disabled={busy}>
        <input aria-label={t('Search documents')} placeholder={t('Search documents')} value={query} onChange={event => setQuery(event.target.value)}/>
        <input aria-label={t('Document type')} placeholder={t('Document type')} value={type} onChange={event => setType(event.target.value)}/>
        <input aria-label={t('Tags')} placeholder={t('Tags')} value={tag} onChange={event => setTag(event.target.value)}/>
        <select aria-label={t('Workspace')} value={workspace} onChange={event => setWorkspace(event.target.value)}>
          <option value="">{t('All workspaces')}</option>
          {identity.workspaces.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <select aria-label={t('File type')} value={format} onChange={event => setFormat(event.target.value)}>
          <option value="">{t('All file types')}</option>
          <option value="application/pdf">PDF</option><option value="image/png">PNG</option>
          <option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option>
        </select>
        <button className="knowledge-button" type="submit"><Search size={15}/>{t('Search')}</button>
        </fieldset>
      </form>
      {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
      {checked.length > 0 && <div className="studio-batch">
        <span>{checked.length} {t('documents')}</span>
        <button type="button" disabled={busy} onClick={() => void archive(checked)}><Archive size={15}/>{t('Archive selected')}</button>
        <button type="button" disabled={busy} onClick={() => setChecked([])}>{t('Cancel')}</button>
      </div>}
      {page && <><div className="knowledge-table-wrap"><table className="knowledge-table studio-library"><thead><tr>
        {!!writable.length && <th><input type="checkbox" aria-label={t('Select this page')} disabled={busy}
          checked={checked.length === writable.length} onChange={event => setChecked(event.target.checked ? writable : [])}/></th>}
        <th>{t('Title')}</th><th>{t('Version')}</th><th>{t('Status')}</th><th>{t('Document type')}</th>
        <th>{t('Tags')}</th><th>{t('Classification')}</th>
        {!!writable.length && <th aria-label={t('Actions')}/>}
      </tr></thead><tbody>{page.documents.map(item => <tr key={item.id} aria-selected={checked.includes(item.id)}>
        {!!writable.length && <td>{item.can_write && <input type="checkbox" disabled={busy} checked={checked.includes(item.id)}
          aria-label={item.title} onChange={event => setChecked(event.target.checked
            ? [...checked, item.id] : checked.filter(id => id !== item.id))}/>}</td>}
        <td><button className="knowledge-link" type="button" disabled={busy} onClick={() => setSelection({ documentId: item.id })}>
          <FileText size={17}/>{item.title}</button></td>
        <td><code>v{item.version}</code></td>
        <td>{item.latest_status ? <span className="studio-status" data-status={item.latest_status}>
          {t(item.latest_status as TranslationKey)}</span> : '—'}</td>
        <td>{item.document_type}</td><td>{item.tags.join(', ') || '—'}</td>
        <td>{t(item.classification === 'internal' ? 'Internal' : 'Confidential')}</td>
        {!!writable.length && <td>{item.can_write && <div className="studio-row-menu"
          onKeyDown={event => { if (event.key === 'Escape') setMenu('') }}
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setMenu('') }}>
          <button disabled={busy} aria-expanded={menu === item.id} aria-label={`${t('Actions')} · ${item.title}`}
            onClick={() => setMenu(menu === item.id ? '' : item.id)}><Ellipsis size={18}/></button>
          {menu === item.id && <button className="knowledge-button" disabled={busy}
            onClick={() => void archive([item.id])}><Archive size={15}/>{t('Archive document')}</button>}
        </div>}</td>}
      </tr>)}</tbody></table></div>
      {!page.documents.length && <p>{t('No accessible documents found.')}</p>}
      <div className="knowledge-controls"><button className="knowledge-button" disabled={busy || offset === 0} onClick={() => setOffset(value => Math.max(0, value - 25))}>{t('Previous')}</button>
        <span>{page.total} {t('documents')}</span><button className="knowledge-button" disabled={busy || offset + 25 >= page.total} onClick={() => setOffset(value => value + 25)}>{t('Next')}</button>
      </div></>}
    </>}
  </section>
}
