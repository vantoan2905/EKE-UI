import { useEffect, useState } from 'react'
import { knowledgeApi, type Version, type VersionSummary } from '../../lib/knowledgeApi'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'
import type { TranslationKey } from '../../lib/i18n'

export function VersionComparison({ current, versions, t }: { current: Version; versions: VersionSummary[]; t: KnowledgeTranslator }) {
  const [selected, setSelected] = useState(versions.find(item => item.id !== current.id && item.status === 'ready')?.id ?? '')
  const [other, setOther] = useState<Version | null>(null)
  const [error, setError] = useState<TranslationKey | null>(null)
  useEffect(() => {
    setOther(null); setError(null)
    if (!selected) return
    const controller = new AbortController()
    void knowledgeApi.version(current.document_id, selected, controller.signal).then(result => {
      if (!controller.signal.aborted) setOther(result)
    }).catch(error => { if (!controller.signal.aborted) setError(knowledgeError(error)) })
    return () => controller.abort()
  }, [current.document_id, selected])
  return <section className="knowledge-comparison">
    <label>{t('Compare with')} <select value={selected} onChange={event => setSelected(event.target.value)}>
      <option value="">{t('Choose version')}</option>
      {versions.filter(item => item.id !== current.id && item.status === 'ready').map(item => <option key={item.id} value={item.id}>v{item.number}</option>)}
    </select></label>
    {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
    {other && <div className="knowledge-compare-grid">
      <article><h3>v{other.number}</h3><pre>{other.markdown}</pre></article>
      <article><h3>v{current.number}</h3><pre>{current.markdown}</pre></article>
    </div>}
    {other && (other.fields.length > 0 || current.fields.length > 0) && <div className="knowledge-compare-grid">
      {[other, current].map(item => <article key={item.id}>
        <h3>v{item.number} · {t('Structured data')}</h3>
        {item.fields.map((field, index) => <p className="knowledge-field-comparison" key={`${field.name}:${index}`}>
          <strong>{field.name.replace(/_/g, ' ')}</strong><br/>
          {field.reviewed_value ?? field.value}
        </p>)}
      </article>)}
    </div>}
  </section>
}
