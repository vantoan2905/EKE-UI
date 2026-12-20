import { ScanText } from 'lucide-react'
import type { ExtractedField } from './useOcrExtraction'
import type { OcrSourceLocation } from './ocrSourceLocation'
import type { KnowledgeTranslator } from './knowledge/KnowledgeStatus'
import type { Reader } from './StudioSplit'

export function fieldLabel(name: string, t: KnowledgeTranslator) {
  if (/^(total|total_amount|total_payment|grand_total|invoice_total|total_payment_amount)$/.test(name)) return t('Total')
  if (name === 'invoice_number') return t('Invoice number')
  if (name === 'customer_name') return t('Customer name')
  if (name === 'amount_due') return t('Amount due')
  return name.replace(/_/g, ' ')
}

export function SourceField({ field, location, markdown, reader, t, reviewed }: {
  field: ExtractedField; location?: OcrSourceLocation; markdown: string
  reader: Reader; t: KnowledgeTranslator; reviewed?: string | null
}) {
  const label = fieldLabel(field.name, t)
  const quote = field.evidence?.trim() || (markdown.slice(field.start, field.end) === field.value ? field.value : '')
  const text = !location && quote ? { markdown, quote, offset: field.start } : undefined
  const selected = reader.source.field === field.name && (location
    ? reader.source.location?.start === location.start && reader.source.location.page === location.page
    : reader.source.text?.offset === field.start)
  const hint = location ? `${t('PDF page')} ${location.page}` : text ? t('Markdown source') : t('No source available')
  return <button type="button" className="ocr-data-field" disabled={!location && !text}
    aria-label={`${label}, ${reviewed ?? field.value}, ${hint}`} aria-pressed={selected}
    onClick={() => reader.open({ location, text, field: field.name })}>
    <span className="ocr-data-label">{label}</span>
    <strong>{reviewed ?? field.value}</strong>
    {quote && quote !== (reviewed ?? field.value) && <span className="ocr-data-evidence">{quote}</span>}
    <small>{(location || text) && <ScanText size={14}/>}{hint}</small>
  </button>
}
