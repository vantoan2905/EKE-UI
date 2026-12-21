import { useEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { knowledgeApi, type Citation, type DocumentText, type Identity } from '../../lib/knowledgeApi'
import type { TranslationKey } from '../../lib/i18n'
import { DocumentDetails } from './DocumentDetails'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'

function DocumentTextSource({ citation, onBack, t }: {
  citation: Citation
  onBack: () => void
  t: KnowledgeTranslator
}) {
  const [document, setDocument] = useState<DocumentText | null>(null)
  const [error, setError] = useState<TranslationKey | null>(null)
  const highlight = useRef<HTMLElement>(null)
  useEffect(() => {
    const request = new AbortController()
    void knowledgeApi.documentText(citation.document_id, request.signal).then(result => {
      if (request.signal.aborted) return
      const chunk = result.chunks.find(item => item.id === citation.chunk_id)
      if (result.version !== citation.version || !chunk || (citation.quote && !chunk.text.includes(citation.quote))) {
        setError('Document access denied or unavailable.')
        return
      }
      setDocument(result)
    }).catch(error => {
      if (!request.signal.aborted) setError(knowledgeError(error))
    })
    return () => request.abort()
  }, [citation])
  useEffect(() => {
    if (document) highlight.current?.scrollIntoView?.({ block: 'center' })
  }, [document])
  return <section className="knowledge-details">
    <div className="knowledge-heading">
      <button type="button" className="knowledge-button" onClick={onBack}><ArrowLeft size={15}/>{t('Back to chat')}</button>
      <h1>{document?.title ?? t('Document details')}</h1>
      {document && <span>v{document.version}</span>}
    </div>
    {error ? <p className="knowledge-error" role="alert">{t(error)}</p> : document ? (
      <article className="knowledge-card ocr-markdown">
        {document.chunks.map(chunk => <p key={chunk.id} style={{ whiteSpace: 'pre-wrap' }}>
          {chunk.id === citation.chunk_id ? <mark ref={highlight}>{chunk.text}</mark> : chunk.text}
        </p>)}
      </article>
    ) : <p role="status">{t('Loading document…')}</p>}
  </section>
}

export function CitationSource({ citation, identity, onBack, t }: {
  citation: Citation
  identity: Identity
  onBack: () => void
  t: KnowledgeTranslator
}) {
  if (!citation.version_id) return <DocumentTextSource citation={citation} onBack={onBack} t={t}/>
  return <DocumentDetails selection={{
    documentId: citation.document_id,
    versionId: citation.version_id,
    location: citation.source_locations[0],
    quote: citation.quote,
  }} identity={identity} onBack={onBack} backLabel="Back to chat" t={t}/>
}
