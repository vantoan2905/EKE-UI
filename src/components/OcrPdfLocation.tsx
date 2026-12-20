import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { TranslationKey } from '../lib/i18n'
import { ChevronLeft, ChevronRight, ExternalLink, Maximize2, Minus, Plus, X } from 'lucide-react'
import { sourceLabel, type Reader } from './StudioSplit'

GlobalWorkerOptions.workerSrc = workerUrl
const assets = import.meta.env.BASE_URL + (import.meta.env.DEV ? 'node_modules/pdfjs-dist/' : 'pdfjs/')

export default function OcrPdfLocation({ url, reader, t }: {
  url: string
  reader: Reader
  t: (key: TranslationKey) => string
}) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null)
  const [failedPage, setFailedPage] = useState<number | null>(null)
  const [renderedPage, setRenderedPage] = useState<number | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const { source, position } = reader
  const location = source.location
  const [page, setPage] = useState(location?.page ?? position.current?.page ?? 1)
  const [zoom, setZoom] = useState(position.current?.zoom ?? 100)
  const [pageInput, setPageInput] = useState(String(page))
  const [initialPosition] = useState(position.current)

  useLayoutEffect(() => {
    if (location) setPage(location.page)
  }, [location])
  useEffect(() => setPageInput(String(page)), [page])

  function goTo(next: number) {
    if (document && next >= 1 && next <= document.numPages && Number.isInteger(next)) {
      if (page !== next) reader.locate(null)
      setPage(next)
      setPageInput(String(next))
    } else setPageInput(String(page))
  }

  useEffect(() => {
    const loading = getDocument({
      url, cMapUrl: assets + 'cmaps/', iccUrl: assets + 'iccs/',
      standardFontDataUrl: assets + 'standard_fonts/', wasmUrl: assets + 'wasm/',
    })
    let active = true
    void loading.promise.then(pdf => {
      if (active) setDocument(pdf)
    }, () => {
      if (active) setFailedPage(0)
    })
    return () => {
      active = false
      void loading.destroy().catch(() => {})
    }
  }, [url])

  useEffect(() => {
    const surface = canvas.current
    if (!document || !surface) return
    let active = true
    let rendering: RenderTask | undefined
    setRenderedPage(null)
    async function renderPage(pdf: PDFDocumentProxy, target: HTMLCanvasElement) {
      const pdfPage = await pdf.getPage(page)
      if (!active) return
      const base = pdfPage.getViewport({ scale: 1 })
      const view = pdfPage.getViewport({ scale: Math.min(2, 1600 / Math.max(base.width, base.height)) })
      target.width = Math.ceil(view.width)
      target.height = Math.ceil(view.height)
      rendering = pdfPage.render({ canvas: target, viewport: view })
      await rendering.promise
      if (active) {
        setFailedPage(null)
        setRenderedPage(page)
      }
    }
    void renderPage(document, surface).catch(() => {
      if (active) setFailedPage(page)
    })
    return () => {
      active = false
      rendering?.cancel()
    }
  }, [document, page])

  const ready = renderedPage === page
  const failed = failedPage === 0 || failedPage === page
  const highlight = location?.page === page ? location.bbox : undefined
  const restore = useRef(initialPosition)
  useLayoutEffect(() => {
    const scroller = viewport.current
    const surface = canvas.current
    if (!ready || !scroller || !surface) return
    const saved = restore.current
    restore.current = undefined
    if (highlight) {
      scroller.scrollTop = surface.clientHeight * (highlight[1] + highlight[3]) / 2 - scroller.clientHeight / 2
      scroller.scrollLeft = surface.clientWidth * (highlight[0] + highlight[2]) / 2 - scroller.clientWidth / 2
    } else if (saved?.page === page) {
      scroller.scrollTop = saved.top
      scroller.scrollLeft = saved.left
    } else if (position.current?.page !== page) {
      scroller.scrollTop = 0
      scroller.scrollLeft = 0
    }
    position.current = { page, zoom, top: scroller.scrollTop, left: scroller.scrollLeft }
  }, [page, ready, zoom, source, position, highlight])

  return <div className="ocr-pdf-location" title={t('Uploaded PDF preview')}>
    <div className="ocr-pdf-location-toolbar">
      <button type="button" aria-label={t('Previous')} disabled={page <= 1} onClick={() => goTo(page - 1)}><ChevronLeft size={16}/></button>
      <input aria-label={t('PDF page')} inputMode="numeric" value={pageInput}
        onChange={event => setPageInput(event.target.value)}
        onBlur={() => goTo(Number(pageInput))}
        onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }}/>
      <span>/ {document?.numPages ?? '…'}</span>
      <button type="button" aria-label={t('Next')} disabled={!document || page >= document.numPages} onClick={() => goTo(page + 1)}><ChevronRight size={16}/></button>
      <i/>
      <button type="button" aria-label={t('Zoom out')} disabled={zoom <= 50} onClick={() => setZoom(zoom - 25)}><Minus size={15}/></button>
      <span>{zoom}%</span>
      <button type="button" aria-label={t('Zoom in')} disabled={zoom >= 300} onClick={() => setZoom(zoom + 25)}><Plus size={15}/></button>
      <button type="button" aria-label={t('Fit width')} title={t('Fit width')} onClick={() => setZoom(100)}><Maximize2 size={15}/></button>
      <a href={url} target="_blank" rel="noopener noreferrer" title={t('Show full PDF')} aria-label={t('Show full PDF')}><ExternalLink size={15}/></a>
    </div>
    {highlight && <div className="studio-highlight-label" role="status">
      {sourceLabel(source, t) || t('Source')} · {t('PDF page')} {page}
      <button type="button" aria-label={t('Clear highlight')} onClick={() => reader.locate(null)}><X size={14}/></button>
    </div>}
    <div className="ocr-pdf-location-scroll" ref={viewport} aria-busy={!ready && !failed}
      onScroll={event => {
        if (ready) position.current = { page, zoom, top: event.currentTarget.scrollTop, left: event.currentTarget.scrollLeft }
      }}>
      {!ready && !failed && <p>{t('Loading PDF page…')}</p>}
      {failed && <p role="alert">{t('Unable to show the selected PDF page.')}</p>}
      <div className="ocr-pdf-location-page" hidden={!ready} style={{ width: `${zoom}%` }}>
        <canvas key={page} ref={canvas} role="img" aria-label={`${t('PDF page')} ${page}`}/>
        {ready && highlight && <span className="ocr-pdf-highlight" aria-label={t('Highlighted source text')} role="img" style={{
          left: `${highlight[0] * 100}%`, top: `${highlight[1] * 100}%`,
          width: `${(highlight[2] - highlight[0]) * 100}%`, height: `${(highlight[3] - highlight[1]) * 100}%`,
        }}/>}
      </div>
    </div>
  </div>
}
