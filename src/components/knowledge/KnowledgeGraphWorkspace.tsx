import { useEffect, useMemo, useState } from 'react'
import { knowledgeApi, type KnowledgeGraph } from '../../lib/knowledgeApi'
import type { TranslationKey } from '../../lib/i18n'
import { DocumentDetails, type DocumentSelection } from './DocumentDetails'
import { useKnowledgeIdentity } from './useKnowledgeIdentity'
import { knowledgeError, type KnowledgeTranslator } from './KnowledgeStatus'

export function KnowledgeGraphWorkspace({ t }: { t: KnowledgeTranslator }) {
  const { identity } = useKnowledgeIdentity()
  const [source, setSource] = useState<DocumentSelection | null>(null)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [graph, setGraph] = useState<KnowledgeGraph>({ nodes: [], edges: [] })
  const [selected, setSelected] = useState('')
  const [zoom, setZoom] = useState(100)
  const [error, setError] = useState<TranslationKey | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (source) return
    const controller = new AbortController()
    setLoading(true); setError(null)
    knowledgeApi.graph(search, controller.signal).then(result => {
      if (!controller.signal.aborted) { setGraph(result) }
    }).catch(error => { if (!controller.signal.aborted) { setError(knowledgeError(error)); setGraph({ nodes: [], edges: [] }) } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [search, source])
  const layout = useMemo(() => {
    const documents = graph.nodes.filter(node => node.kind === 'document')
    const entities = graph.nodes.filter(node => node.kind !== 'document')
    const positions = new Map<string, { x: number; y: number }>()
    documents.forEach((node, index) => positions.set(node.id, { x: 135, y: 45 + index * 76 }))
    entities.forEach((node, index) => positions.set(node.id, { x: 500 + (index % 2) * 230, y: 45 + Math.floor(index / 2) * 76 }))
    return { positions, height: Math.max(240, documents.length * 76 + 20, Math.ceil(entities.length / 2) * 76 + 20) }
  }, [graph.nodes])
  const active = graph.nodes.find(node => node.id === selected)
  const edges = graph.edges.filter(edge => edge.source === selected || edge.target === selected)
  if (source && identity) return <DocumentDetails selection={source} identity={identity} t={t}
    backLabel="Back to entity" onBack={() => { setGraph({ nodes: [], edges: [] }); setSource(null) }}/>
  return <section className="knowledge-workspace">
    <div className="knowledge-heading"><h1>{t('Knowledge Graph')}</h1></div>
    <form className="knowledge-card knowledge-controls" onSubmit={event => { event.preventDefault(); setSelected(''); setSearch(query) }}>
      <input aria-label={t('Search entities')} placeholder={t('Search entities')} value={query} onChange={event => setQuery(event.target.value)}/>
      <button type="submit" className="knowledge-button">{t('Search')}</button>
      <span>{graph.nodes.length} {t('nodes')} · {graph.edges.length} {t('relationships')}</span>
      <button className="knowledge-button" type="button" aria-label={t('Zoom out')} disabled={zoom <= 50} onClick={() => setZoom(value => value - 25)}>−</button>
      <span>{zoom}%</span>
      <button className="knowledge-button" type="button" aria-label={t('Zoom in')} disabled={zoom >= 150} onClick={() => setZoom(value => value + 25)}>+</button>
    </form>
    {error && <p role="alert" className="knowledge-error">{t(error)}</p>}
    {loading ? <p role="status">{t('Loading graph…')}</p> : !graph.nodes.length && !error ? <p>{t('No accessible graph evidence found.')}</p> : null}
    <div className="studio-graph-layout">
    {!!graph.nodes.length && <div className="knowledge-graph-scroll">
      <div style={{ width: 870 * zoom / 100, height: layout.height * zoom / 100 }}>
      <div className="knowledge-graph" style={{ width: 870, height: layout.height, transform: `scale(${zoom / 100})`, transformOrigin: 'top left' }}>
        <svg width="870" height={layout.height} aria-hidden="true">
          {graph.edges.map((edge, index) => {
            const start = layout.positions.get(edge.source), end = layout.positions.get(edge.target)
            return start && end && <line key={index} x1={start.x} y1={start.y} x2={end.x} y2={end.y}
              className={selected === edge.source || selected === edge.target ? 'knowledge-edge-active' : 'knowledge-edge'}/>
          })}
        </svg>
        {graph.nodes.map(node => {
          const position = layout.positions.get(node.id)!
          return <button key={node.id} type="button" className={`knowledge-node ${node.kind === 'document' ? 'knowledge-node-document' : ''}`}
            aria-pressed={selected === node.id} style={{ left: position.x, top: position.y }}
            title={node.label} onClick={() => setSelected(node.id)}><small>{node.kind}</small><span>{node.label}</span></button>
        })}
      </div>
      </div>
    </div>}
    {active && <aside className="knowledge-card studio-inspector">
      <button className="knowledge-link" type="button" onClick={() => setSelected('')}>{t('Close panel')}</button>
      <h2>{active.label}</h2>
      {edges.map((edge, index) => <article key={index} className="knowledge-evidence">
        <p>{graph.nodes.find(node => node.id === (edge.source === selected ? edge.target : edge.source))?.label}</p>
        <strong>{edge.relationship.replace(/_/g, ' ')}</strong><p>{edge.evidence}</p>
        <button className="knowledge-button" type="button" disabled={!identity} onClick={() => setSource({
          documentId: edge.document_id, versionId: edge.version_id ?? undefined, location: edge.source_locations[0],
          quote: ['belongs_to', 'tagged'].includes(edge.relationship) ? undefined : edge.evidence,
        })}>{t('Open source document')}</button>
      </article>)}
    </aside>}
    </div>
  </section>
}
