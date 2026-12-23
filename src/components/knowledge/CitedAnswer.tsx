import { useState, type ReactNode } from 'react'
import type { Answer, Citation } from '../../lib/knowledgeApi'
import type { KnowledgeTranslator } from './KnowledgeStatus'

export function CitedAnswer({ answer, onCitation, t, scoped = false }: {
  answer: Answer
  onCitation: (citation: Citation, label: string) => void
  t: KnowledgeTranslator
  scoped?: boolean
}) {
  const [active, setActive] = useState<number | null>(null)
  const used = new Set<number>()

  function link(citation: Citation, index: number, key: number) {
    used.add(index)
    const page = citation.source_locations[0]?.page
    const label = `[${index + 1}]`
    return <button key={key} type="button" className="studio-citation" aria-pressed={active === index}
      title={citation.quote} onClick={() => { setActive(index); onCitation(citation, label) }}>
      {label} · {page ? `${t('page')} ${page}` : t('Source')}
      {!scoped && ` · ${citation.title} · v${citation.version}`}
    </button>
  }

  const parts: ReactNode[] = answer.answer.split(/(\[[^[\]\n]+\])/g).map((part, key) => {
    if (key % 2 === 0) return part
    const reference = part.slice(1, -1)
    const index = answer.citations.findIndex(item => (item.reference || item.chunk_id) === reference)
    return index < 0 ? part : link(answer.citations[index], index, key)
  })
  answer.citations.forEach((citation, index) => {
    if (!used.has(index)) parts.push(link(citation, index, parts.length))
  })
  return <>{parts}</>
}
