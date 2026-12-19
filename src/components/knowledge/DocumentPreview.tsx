import { lazy, Suspense, useEffect, useState } from 'react'
import { knowledgeApi, type Version } from '../../lib/knowledgeApi'
import type { OcrSourceLocation } from '../ocrSourceLocation'
import type { KnowledgeTranslator } from './KnowledgeStatus'

const PdfLocation = lazy(() => import('../OcrPdfLocation'))

export function DocumentPreview({ version, location, clearLocation, t }: {
  version: Version; location: OcrSourceLocation | null; clearLocation: () => void; t: KnowledgeTranslator
}) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setUrl(''); setFailed(false)
    if (!version.filename) return
    const controller = new AbortController()
    let objectUrl: string | undefined
    void knowledgeApi.file(version.document_id, version.id, controller.signal).then(file => {
      if (controller.signal.aborted) return
      objectUrl = URL.createObjectURL(file)
      setUrl(objectUrl)
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [version.document_id, version.id, version.filename])
  return <section className="knowledge-preview" aria-label={t('Original document')}>
    <div className="knowledge-preview-header">{t('Original document')}{version.filename && <small>{version.filename}</small>}</div>
    {!version.filename ? <p>{t('Original file is unavailable for this revision.')}</p>
      : failed ? <p role="alert">{t('Document access denied or unavailable.')}</p>
      : !url ? <p role="status">{t('Loading document…')}</p>
      : version.media_type === 'application/pdf' ? (
        location ? <Suspense fallback={<p>{t('Loading PDF page…')}</p>}>
          <PdfLocation key={version.id} url={url} location={location} onClose={clearLocation} t={t}/>
        </Suspense> : <iframe title={t('Uploaded PDF preview')} src={url}/>
      ) : <img src={url} alt={t('Uploaded document preview')}/>}
  </section>
}
