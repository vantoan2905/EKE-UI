import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { FileText, GripVertical, ListChecks, X } from 'lucide-react'
import { fieldLabel } from './SourceField'
import type { OcrSourceLocation } from './ocrSourceLocation'
import type { KnowledgeTranslator } from './knowledge/KnowledgeStatus'

export type ReadingPosition = { page: number; zoom: number; top: number; left: number }
export type TextEvidence = { markdown: string; quote: string; offset?: number }
export type Source = { location?: OcrSourceLocation; text?: TextEvidence; label?: string; field?: string }
export type ReaderSnapshot = { source: Source; position?: ReadingPosition }

export function sourceLabel(source: Source, t: KnowledgeTranslator) {
  return source.field ? fieldLabel(source.field, t) : source.label
}

export function useReader(initial?: ReaderSnapshot) {
  const [source, setSource] = useState<Source>(initial?.source ?? {})
  const [pane, setPane] = useState<'document' | 'results'>('document')
  const position = useRef(initial?.position)
  const open = useCallback((target: Source) => {
    setSource(target)
    setPane('document')
  }, [])
  const locate = useCallback((location: OcrSourceLocation | null) => {
    if (location) open({ location })
    else setSource({})
  }, [open])
  return { source, pane, setPane, open, locate, position }
}

export type Reader = ReturnType<typeof useReader>

function EvidencePreview({ text, label, close, t }: {
  text: TextEvidence; label?: string; close: () => void; t: KnowledgeTranslator
}) {
  const { markdown, quote, offset } = text
  const mark = useRef<HTMLElement>(null)
  const start = offset === undefined ? markdown.indexOf(quote) : markdown.lastIndexOf(quote, offset)
  const end = start + quote.length
  const scroller = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (scroller.current && mark.current) {
      scroller.current.scrollTop = mark.current.offsetTop - scroller.current.clientHeight / 2
    }
  }, [text])
  return <section ref={scroller} className="studio-evidence" aria-label={t('Markdown source')}>
    <div className="studio-bar"><strong>{t('Markdown source')}</strong>
      <button type="button" onClick={close} aria-label={t('Original document')}><X size={17}/></button>
    </div>
    <div>
      {label && <strong>{label}</strong>}
      <pre>{start >= 0 && markdown.slice(Math.max(0, start - 240), start)}<mark ref={mark}>{quote}</mark>{start >= 0 && markdown.slice(end, end + 320)}</pre>
    </div>
  </section>
}

export function StudioSplit({ reader, original, children, t }: {
  reader: Reader; original: ReactNode; children: ReactNode; t: KnowledgeTranslator
}) {
  const [width, setWidth] = useState(55)
  const grid = useRef<HTMLDivElement>(null)
  function resize(value: number) {
    setWidth(Math.min(70, Math.max(30, Math.round(value))))
  }
  return <div className="studio-split" data-pane={reader.pane}>
    <div className="studio-mobile-switch" role="group" aria-label={t('Document preview')}>
      <button type="button" aria-pressed={reader.pane === 'document'} onClick={() => reader.setPane('document')}>
        <FileText size={15}/>{t('Document')}
      </button>
      <button type="button" aria-pressed={reader.pane === 'results'} onClick={() => reader.setPane('results')}>
        <ListChecks size={15}/>{t('Results')}
      </button>
    </div>
    <div className="studio-grid" ref={grid} style={{ gridTemplateColumns: `minmax(0, ${width}fr) 14px minmax(0, ${100-width}fr)` }}>
      <div className="studio-original">
        {original}
        {reader.source.text && <EvidencePreview text={reader.source.text} label={sourceLabel(reader.source, t)}
          close={() => reader.locate(null)} t={t}/>}
      </div>
      <div className="studio-divider" role="separator" aria-label={t('Resize document panel')}
        aria-orientation="vertical" aria-valuemin={30} aria-valuemax={70} aria-valuenow={width} tabIndex={0}
        onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={event => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId) || !grid.current) return
          const rect = grid.current.getBoundingClientRect()
          resize(100 * (event.clientX - rect.left) / rect.width)
        }}
        onDoubleClick={() => resize(55)}
        onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault()
            resize(width + (event.key === 'ArrowLeft' ? -5 : 5))
          }
        }}><GripVertical size={14}/></div>
      <div className="studio-results">{children}</div>
    </div>
  </div>
}
