import type { Reader } from './StudioSplit'
import { SourceField } from './SourceField'
import { ArrowDownToLine, Sparkles } from 'lucide-react'
import type { TranslationKey } from '../lib/i18n'
import { findSourceLocation, type OcrSourceLocation } from './ocrSourceLocation'
import type { ExtractedField, OcrExtractionState } from './useOcrExtraction'

export function OcrExtractionPanel({ extraction, markdown, filename, locations, reader, disabled, t }: {
  extraction: OcrExtractionState
  markdown: string
  filename?: string
  locations?: OcrSourceLocation[]
  reader: Reader
  disabled: boolean
  t: (key: TranslationKey) => string
}) {
  const { result, error, running, run } = extraction
  function source(field: ExtractedField) {
    return locations && findSourceLocation(locations, field.start, field.end)
  }
  function download() {
    if (!result) return
    const data = {
      ...result,
      filename,
      fields: result.fields.map(field => ({ ...field, source_location: source(field) })),
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${(filename || 'document').replace(/\.[^.]+$/, '') || 'document'}.fields.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <section className="ocr-data-panel" aria-label={t('Structured data')}>
    <div className="ocr-data-controls">
      <button className="ocr-primary" type="button" onClick={() => void run(markdown)}
        disabled={disabled || running || !markdown.trim()}>
        <Sparkles size={16}/>{t('Extract fields')}
      </button>
      <button className="ocr-data-export" type="button" onClick={download} disabled={!result || running}>
        <ArrowDownToLine size={15}/>{t('Export JSON')}
      </button>
    </div>
    {running && <p className="ocr-data-message" role="status">{t('Extracting document fields…')}</p>}
    {error && <p className="ocr-error" role="alert">{t(error)}</p>}
    {result && <>
      <p className="ocr-data-model">{result.model} · {result.fields.length} {t('fields')}</p>
      {result.discarded > 0 && <p className="ocr-data-message" role="status">
        {t('Unverified fields omitted')} ({result.discarded})
      </p>}
      {!result.fields.length && <p className="ocr-data-message">{t('No source-grounded fields found.')}</p>}
      <div className="ocr-data-fields">
        {result.fields.map(field => <SourceField key={`${field.name}:${field.start}:${field.end}`}
          field={field} location={source(field)} reader={reader} markdown={markdown} t={t}/>)}
      </div>
    </>}
    {!running && !result && !error && <p className="ocr-data-message">{t('Extract structured fields from the current OCR Markdown.')}</p>}
  </section>
}
