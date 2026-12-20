import { useEffect, useMemo, useState } from 'react'
import { fieldLabel } from '../SourceField'
import { diffLines } from 'diff'
import { knowledgeApi, type Version, type VersionSummary } from '../../lib/knowledgeApi'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'
import type { TranslationKey } from '../../lib/i18n'

function content(version: Version, fields: boolean) {
  if (!fields) return version.markdown
  return version.fields.map(field => JSON.stringify([field.name, field.reviewed_value ?? field.value]))
    .sort().join('\n')
}

export function VersionComparison({ current, versions, t }: {
  current: Version; versions: VersionSummary[]; t: KnowledgeTranslator
}) {
  const [selected, setSelected] = useState(versions.find(item => item.id !== current.id && item.status === 'ready')?.id ?? '')
  const [other, setOther] = useState<Version | null>(null)
  const [fields, setFields] = useState(false)
  const [error, setError] = useState<TranslationKey | null>(null)
  useEffect(() => {
    setOther(null)
    setError(null)
    if (!selected) return
    const controller = new AbortController()
    void knowledgeApi.version(current.document_id, selected, controller.signal).then(result => {
      if (!controller.signal.aborted) setOther(result)
    }).catch(error => { if (!controller.signal.aborted) setError(knowledgeError(error)) })
    return () => controller.abort()
  }, [current.document_id, selected])

  const changes = useMemo(() => {
    if (!other || other.id !== selected) return []
    const before = content(other, fields)
    const after = content(current, fields)
    const diff = diffLines(before, after, { timeout: 150, ignoreNewlineAtEof: fields })
    return diff?.filter(part => part.added || part.removed)
  }, [other, current, fields, selected])

  return <section className="knowledge-comparison">
    <div className="knowledge-controls">
      <label>{t('Compare with')}
        <select value={selected} onChange={event => setSelected(event.target.value)}>
          <option value="">{t('Choose version')}</option>
          {versions.filter(item => item.id !== current.id && item.status === 'ready').map(item =>
            <option key={item.id} value={item.id}>v{item.number}</option>)}
        </select>
      </label>
      <span>→ v{current.number}</span>
    </div>
    <div className="ocr-tabs">
      <button aria-pressed={!fields} onClick={() => setFields(false)}>Markdown</button>
      <button aria-pressed={fields} onClick={() => setFields(true)}>{t('Structured data')}</button>
    </div>
    {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
    {other && !changes && <p role="status">{t('Too many changes to compare. Try a closer version.')}</p>}
    {other && changes?.length === 0 && <p>{t('No changes')}</p>}
    {other && changes?.map((part, index) => <div key={index} className="studio-change" data-added={part.added}>
      <strong>{t(part.added ? 'Added' : 'Removed')} · v{part.added ? current.number : other.number}</strong>
      {fields ? part.value.split('\n').filter(Boolean).map((line, lineIndex) => {
        const [name, value] = JSON.parse(line) as [string, string]
        return <p key={lineIndex}><b>{fieldLabel(name, t)}</b> {value}</p>
      }) : <pre>{part.value}</pre>}
    </div>)}
  </section>
}
