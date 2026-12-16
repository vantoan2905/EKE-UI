import { useEffect, useRef, useState } from 'react'
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { TranslationKey } from '../lib/i18n'
import type { OcrSourceLocation } from './ocrSourceLocation'

GlobalWorkerOptions.workerSrc = workerUrl
const assets = import.meta.env.BASE_URL + (import.meta.env.DEV ? 'node_modules/pdfjs-dist/' : 'pdfjs/')

export default function OcrPdfLocation({ url, location, onClose, t }: {
  url: string
  location: OcrSourceLocation
  onClose: () => void
  t: (key: TranslationKey) => string
}) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null)
  const [failedPage, setFailedPage] = useState<number | null>(null)
  const [renderedPage, setRenderedPage] = useState<number | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const page = location.page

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

  const [left, top, right, bottom] = location.bbox
  const ready = renderedPage === page
  const failed = failedPage === 0 || failedPage === page
  useEffect(() => {
    const scroller = viewport.current
    if (!ready || !scroller || !canvas.current) return
    scroller.scrollTop = canvas.current.clientHeight * (location.bbox[1] + location.bbox[3]) / 2
      - scroller.clientHeight / 2
  }, [location, ready])

  return <div className="ocr-pdf-location">
    <div className="ocr-pdf-location-toolbar">
      <span role="status">{t('PDF page')} {page}{document && ` / ${document.numPages}`}</span>
      <button type="button" onClick={onClose}>{t('Show full PDF')}</button>
    </div>
    <div className="ocr-pdf-location-scroll" ref={viewport} aria-busy={!ready && !failed}>
      {!ready && !failed && <p>{t('Loading PDF page…')}</p>}
      {failed && <p role="alert">{t('Unable to show the selected PDF page.')}</p>}
      <div className="ocr-pdf-location-page" hidden={!ready}>
        <canvas key={page} ref={canvas} role="img" aria-label={`${t('PDF page')} ${page}`}/>
        {ready && <span className="ocr-pdf-highlight" aria-label={t('Highlighted source text')} role="img" style={{
          left: `${left * 100}%`, top: `${top * 100}%`, width: `${(right - left) * 100}%`,
          height: `${(bottom - top) * 100}%`,
        }}/>}
      </div>
    </div>
  </div>
}
