import { useEffect, useState } from 'react'
import { knowledgeApi, type LibraryDocument, type LibraryFilters } from '../../lib/knowledgeApi'
import type { TranslationKey } from '../../lib/i18n'
import { useKnowledgeIdentity } from './useKnowledgeIdentity'
import { DocumentUpload, type LibraryUpload } from './DocumentUpload'
import { DocumentDetails, type DocumentSelection } from './DocumentDetails'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'

export function DocumentLibrary({ initialUpload, initialSelection, onBackToChat, t }: {
  initialUpload?: LibraryUpload | null; initialSelection?: DocumentSelection | null
  onBackToChat: () => void; t: KnowledgeTranslator
}) {
  const { identity, error: identityError } = useKnowledgeIdentity()
  const [selection, setSelection] = useState(initialSelection ?? null)
  const [showUpload, setShowUpload] = useState(Boolean(initialUpload))
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState<LibraryFilters>({ query: '' })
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
    void knowledgeApi.search(search, offset, controller.signal).then(result => {
      if (!controller.signal.aborted) setPage(result)
    }).catch(error => { if (!controller.signal.aborted) setError(knowledgeError(error)) })
    return () => controller.abort()
  }, [identity, selection, search, offset])

  if (selection && identity) return <DocumentDetails key={selection.documentId} selection={selection}
    identity={identity} onBack={() => { setSelection(null); setShowUpload(false) }} t={t}/>
  return <section className="knowledge-workspace">
    <div className="knowledge-heading"><h1>{t('Document Library')}</h1>
      <button className="knowledge-button" type="button" onClick={onBackToChat}>{t('Back to chat')}</button>
      {identity?.capabilities.includes('document:ingest') && <button className="ocr-primary" type="button" onClick={() => setShowUpload(value => !value)}>{t('Upload document')}</button>}
    </div>
    {identityError && <p role="alert" className="knowledge-error">{t(identityError === 'denied'
      ? 'Your account needs an organization membership.' : 'Unable to complete the request. Try again.')}</p>}
    {!identity && !identityError && <p role="status">{t('Loading document…')}</p>}
    {identity && <>
      {showUpload && identity.capabilities.includes('document:ingest') && <DocumentUpload identity={identity} initial={initialUpload}
        t={t} onCreated={job => { setShowUpload(false); setSelection({ documentId: job.document_id, versionId: job.version_id, openChat: initialUpload?.openChat }) }}/>}
      <form className="knowledge-controls knowledge-card" onSubmit={event => {
        event.preventDefault()
        setOffset(0)
        setSearch({ query: query.trim(), document_type: type.trim(), tag: tag.trim(), workspace_id: workspace })
      }}>
        <input aria-label={t('Search documents')} placeholder={t('Search documents')} value={query} onChange={event => setQuery(event.target.value)}/>
        <input aria-label={t('Document type')} placeholder={t('Document type')} value={type} onChange={event => setType(event.target.value)}/>
        <input aria-label={t('Tags')} placeholder={t('Tags')} value={tag} onChange={event => setTag(event.target.value)}/>
        <select aria-label={t('Workspace')} value={workspace} onChange={event => setWorkspace(event.target.value)}>
          <option value="">{t('All workspaces')}</option>
          {identity.workspaces.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button className="knowledge-button" type="submit">{t('Search')}</button>
      </form>
      {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
      {page && <><div className="knowledge-table-wrap"><table className="knowledge-table"><thead><tr>
        <th>{t('Title')}</th><th>{t('Document type')}</th><th>{t('Tags')}</th><th>{t('Classification')}</th><th>{t('Version')}</th><th>{t('Status')}</th>
      </tr></thead><tbody>{page.documents.map(document => <tr key={document.id}>
        <td><button className="knowledge-link" type="button" onClick={() => setSelection({ documentId: document.id })}>{document.title}</button></td>
        <td>{document.document_type}</td><td>{document.tags.join(', ') || '—'}</td><td>{document.classification}</td><td>v{document.version}</td>
        <td>{document.latest_status ? t(document.latest_status as TranslationKey) : '—'}</td>
      </tr>)}</tbody></table></div>
      {!page.documents.length && <p>{t('No accessible documents found.')}</p>}
      <div className="knowledge-controls"><button className="knowledge-button" disabled={offset === 0} onClick={() => setOffset(value => Math.max(0, value - 25))}>{t('Previous')}</button>
        <span>{page.total} {t('documents')}</span><button className="knowledge-button" disabled={offset + 25 >= page.total} onClick={() => setOffset(value => value + 25)}>{t('Next')}</button>
      </div></>}
    </>}
  </section>
}
