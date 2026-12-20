import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize from 'rehype-sanitize'
import rehypeKatex from 'rehype-katex'
import { useMemo, useState } from 'react'
import { knowledgeApi, type Version } from '../../lib/knowledgeApi'
import type { TranslationKey } from '../../lib/i18n'
import type { Reader } from '../StudioSplit'
import { SourceField } from '../SourceField'
import { findSourceLocation } from '../ocrSourceLocation'
import { MARKDOWN_SCHEMA, ocrMarkdownComponents } from '../ocrMarkdown'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'

export function VersionEditor({ version, onUpdated, reader, t }: {
  version: Version; onUpdated: (version: Version) => void; reader: Reader; t: KnowledgeTranslator
}) {
  const [markdown, setMarkdown] = useState(version.markdown)
  const { locate } = reader
  const [editing, setEditing] = useState(false)
  const [fieldsOpen, setFieldsOpen] = useState(false)
  const [values, setValues] = useState(version.fields.map(field => field.reviewed_value ?? null))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<TranslationKey | null>(null)
  const reviewing = version.can_write && version.status === 'review'
  const dirty = markdown !== version.markdown || values.some((value, index) => value !== (version.fields[index].reviewed_value ?? null))
  const pdf = version.media_type === 'application/pdf' && !!version.filename
  const locations = pdf && markdown === version.markdown ? version.source_locations : undefined
  const markdownComponents = useMemo(
    () => ocrMarkdownComponents(locations, version.image_urls, locate, t),
    [locations, version.image_urls, locate, t],
  )

  async function mutate(action: 'review' | 'publish' | 'restore' | 'edit') {
    if (busy) return
    setBusy(true); setError(null)
    try {
      const changed = action === 'review' ? await knowledgeApi.review(version.document_id, version, markdown, values)
        : action === 'publish' ? await knowledgeApi.publish(version.document_id, version)
          : action === 'restore' ? await knowledgeApi.restore(version.document_id, version)
            : await knowledgeApi.createEdit(version.document_id, version)
      onUpdated(changed)
    } catch (error) { setError(knowledgeError(error)) } finally { setBusy(false) }
  }

  return <section className="knowledge-review">
    <div className="knowledge-controls">
      <span className="studio-status" data-status={version.status}>{t(version.status as TranslationKey)}</span>
      {version.is_mock && <small>{t('Sample result')}</small>}
      {reviewing && <>
        <button type="button" className="knowledge-button" disabled={busy || !dirty} onClick={() => void mutate('review')}>{t('Save review')}</button>
        <button type="button" className="ocr-primary" disabled={busy || dirty || !markdown.trim()} onClick={() => void mutate('publish')}>{t('Publish version')}</button></>}
      {version.status === 'ready' && version.can_write && <>
        <button className="knowledge-button" type="button" disabled={busy} onClick={() => void mutate('edit')}>{t('Create editable revision')}</button>
        <button className="knowledge-button" type="button" disabled={busy}
          onClick={() => { if (window.confirm(t('Restore this revision as a new version?'))) void mutate('restore') }}>{t('Restore version')}</button>
      </>}
    </div>
    {version.job_error && <p role="status" className="knowledge-error">{version.job_error}</p>}
    {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
    {['queued', 'processing'].includes(version.status) && <p role="status" className="ocr-status">{t('Running OCR…')}</p>}
    <div className="ocr-tabs">
      <button type="button" aria-pressed={!fieldsOpen} onClick={() => setFieldsOpen(false)}>Markdown</button>
      <button type="button" aria-pressed={fieldsOpen} onClick={() => setFieldsOpen(true)}>{t('Structured data')} ({version.fields.length})</button>
      {reviewing && !fieldsOpen && <button className="knowledge-link" type="button"
        onClick={() => setEditing(value => !value)}>{t(editing ? 'View' : 'Edit')}</button>}
    </div>
    <div hidden={fieldsOpen} className="studio-markdown">
    {reviewing && editing ? <textarea className="knowledge-editor" aria-label={t('Markdown result')} value={markdown} onChange={event => { setMarkdown(event.target.value); locate(null) }}/>
      : <article className="ocr-markdown knowledge-markdown" aria-label={t('Markdown preview')}>
        <Markdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeRaw, [rehypeSanitize, MARKDOWN_SCHEMA], rehypeKatex]}
          components={markdownComponents}>
          {markdown}
        </Markdown>
      </article>}
    </div>
    <div className="knowledge-fields" hidden={!fieldsOpen}>
      {!version.fields.length && <p className="ocr-data-message">{t('No source-grounded fields found.')}</p>}
      {version.fields.map((field, index) => {
        const location = pdf
          ? findSourceLocation(version.raw_source_locations ?? version.source_locations, field.start, field.end)
          : undefined
        return <div key={`${field.name}:${field.start}:${index}`}>
          <SourceField field={field} location={location} markdown={version.raw_markdown}
            reader={reader} reviewed={values[index]} t={t}/>
          {reviewing && <label>{t('Reviewed value')}
            <input aria-label={field.name} value={values[index] ?? field.value}
              onChange={event => setValues(previous => previous.map((value, item) => item === index ? event.target.value : value))}/>
          </label>}
        </div>
      })}
    </div>
  </section>
}
