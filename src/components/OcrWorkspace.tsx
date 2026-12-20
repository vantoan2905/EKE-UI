import Markdown from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize from 'rehype-sanitize'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import 'katex/dist/katex.min.css'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { ArrowDownToLine, Check, Copy, FileImage, FileText, FileUp, ScanText, Sparkles, X, ZoomIn, ZoomOut } from 'lucide-react'
import { API_BASE_URL, TOKEN_KEY } from '../lib/auth'
import type { TranslationKey } from '../lib/i18n'
import { MARKDOWN_SCHEMA, ocrMarkdownComponents } from './ocrMarkdown'
import { StudioSplit, useReader, type ReaderSnapshot } from './StudioSplit'
import { OcrExtractionPanel } from './OcrExtractionPanel'
import { readSourceLocations, type OcrSourceLocation } from './ocrSourceLocation'
import { useOcrExtraction } from './useOcrExtraction'

type Translator = (key: TranslationKey) => string
const OcrPdfLocation = lazy(() => import('./OcrPdfLocation'))
const MAX_FILE_SIZE = 25 * 1024 * 1024
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const OCR_MODE_LABELS: Record<string, TranslationKey | undefined> = {
  mineru: 'MinerU GPU',
  marker: 'Marker PDF',
  tesseract: 'Tesseract',
  paddleocr: 'PaddleOCR',
}
type OcrMode = { name: string; installed: boolean; file_types: string[] }
type OcrCatalog = { count: number; modes: OcrMode[] }
function supportsFile(mode: OcrMode | undefined, file: File) {
  const fileType = IMAGE_TYPES.includes(file.type) ? 'image' : 'pdf'
  return !mode?.file_types.length || mode.file_types.includes(fileType)
}

export function OcrWorkspace({ t, onSave }: { t: Translator; onSave?: (file: File, engine: string, runId?: string, openChat?: boolean, reviewMarkdown?: string, reader?: ReaderSnapshot) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [content, setContent] = useState('')
  const [outputMode, setOutputMode] = useState<'view' | 'edit' | 'data'>('edit')
  const [zoom, setZoom] = useState(100)
  const [error, setError] = useState<TranslationKey | null>(null)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle')
  const [dragging, setDragging] = useState(false)
  const [mode, setMode] = useState('')
  const [catalog, setCatalog] = useState<OcrCatalog | null>(null)
  const [catalogError, setCatalogError] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const extraction = useOcrExtraction()

  useEffect(() => {
    const token = sessionStorage.getItem(TOKEN_KEY)
    if (!token) return
    const controller = new AbortController()
    void (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/ocr/modes`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Could not load OCR modes')
        const data: OcrCatalog = await response.json()
        if (!Array.isArray(data?.modes) || data.count !== data.modes.length) {
          throw new Error('Invalid OCR mode catalog')
        }
        if (!controller.signal.aborted) setCatalog(data)
      } catch {
        if (!controller.signal.aborted) setCatalogError(true)
      }
    })()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!file) { setPreview(''); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const request = useRef<AbortController | null>(null)
  const [running, setRunning] = useState(false)
  const reader = useReader()
  const { locate } = reader
  const [result, setResult] = useState<{
    engine: string; pages: number; is_mock: boolean; image_urls?: Record<string, string>;
    markdown: string; source_locations: OcrSourceLocation[]
    ocr_run_id?: string
  } | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const isImage = file ? IMAGE_TYPES.includes(file.type) : false
  const locations = !isImage && result?.markdown === content ? result.source_locations : undefined
  const imageUrls = result?.image_urls
  const markdownComponents = useMemo(
    () => ocrMarkdownComponents(locations, imageUrls, locate, t),
    [imageUrls, locations, locate, t],
  )

  function resetRequest() {
    request.current?.abort()
    request.current = null
    reader.position.current = undefined
    reader.setPane('document')
    setRunning(false)
    setResult(null)
    locate(null)
    setOutputMode('edit')
    extraction.reset()
  }

  async function runOcr() {
    if (!file || request.current) return
    const token = sessionStorage.getItem(TOKEN_KEY)
    if (!token) { setError('Sign in again to run OCR.'); return }
    if (content && !window.confirm(t('Replace the current Markdown with the OCR result?'))) return
    extraction.reset()
    const controller = new AbortController()
    request.current = controller
    reader.setPane('results')
    setRunning(true)
    setError(null)
    const body = new FormData()
    body.append('file', file)
    try {
      const parameters = new URLSearchParams()
      if (mode) parameters.set('engine', mode)
      if (onSave) parameters.set('persist', 'true')
      const query = parameters.size ? `?${parameters}` : ''
      const response = await fetch(`${API_BASE_URL}/ocr/markdown${query}`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` }, body, signal: controller.signal,
      })
      if (controller.signal.aborted) return
      if (!response.ok) {
        const errors: Record<number, TranslationKey> = {
          401: 'Sign in again to run OCR.',
          413: 'The file must be 25 MB or smaller.',
          415: 'This file is unsupported by the selected OCR model.',
          422: 'Unable to read this document.',
          503: 'OCR is unavailable. Try again later.',
        }
        setError(errors[response.status] ?? 'OCR failed. Please try again.')
        return
      }
      const data = await response.json()
      if (controller.signal.aborted) return
      if (typeof data?.markdown !== 'string' || typeof data.is_mock !== 'boolean'
        || typeof data.engine !== 'string' || !Number.isInteger(data.pages)) throw new Error('Invalid OCR response')
      setContent(data.markdown)
      setOutputMode(data.markdown.trim() ? 'view' : 'edit')
      locate(null)
      setResult({
        engine: data.engine, pages: data.pages, is_mock: data.is_mock, image_urls: data.image_urls,
        markdown: data.markdown, source_locations: readSourceLocations(data.source_locations, data.markdown.length, data.pages),
        ocr_run_id: typeof data.ocr_run_id === 'string' ? data.ocr_run_id : undefined,
      })
      setCopyState('idle')
    } catch {
      if (!controller.signal.aborted) setError('OCR failed. Please try again.')
    } finally {
      if (request.current === controller) {
        request.current = null
        setRunning(false)
      }
    }
  }

  function selectFile(next: File | undefined) {
    if (!next) return
    const isPdf = next.type === 'application/pdf' || (next.type === '' && next.name.toLowerCase().endsWith('.pdf'))
    const isImage = IMAGE_TYPES.includes(next.type)
    if (!isPdf && !isImage) { setError('Choose a PDF, PNG, JPEG, or WebP file.'); return }
    if (next.size > MAX_FILE_SIZE) { setError('The file must be 25 MB or smaller.'); return }
    resetRequest()
    if (!supportsFile(catalog?.modes.find(option => option.name === mode), next)) setMode('')
    setFile(next); setContent(''); setZoom(100); setError(null); setCopyState('idle')
  }
  function onFile(event: ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0])
    event.target.value = ''
  }
  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault(); setDragging(false); selectFile(event.dataTransfer.files[0])
  }
  function clearFile() { resetRequest(); setFile(null); setContent(''); setError(null); setZoom(100); setCopyState('idle') }
  async function copyContent() {
    try { await navigator.clipboard.writeText(content); setCopyState('copied') } catch { setCopyState('error') }
  }
  function downloadContent() {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${(file?.name || 'document').replace(/\.[^.]+$/, '') || 'document'}.md`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function save(openChat: boolean) {
    if (!file || !result || !onSave) return
    onSave(file, result.engine, result.ocr_run_id, openChat, content === result.markdown ? undefined : content,
      { source: reader.source, position: reader.position.current })
  }

  return <section className="ocr-workspace" aria-label={t('OCR workspace')}>
    <h1 className="sr-only">{t('OCR workspace')}</h1>
    <input ref={input} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" onChange={onFile} aria-label={t('Choose a document')} hidden/>
    {error && <p className="ocr-error" role="alert">{t(error)}</p>}
    {catalogError && <p className="ocr-error" role="status">{t('OCR model list is unavailable. Automatic mode is still available.')}</p>}
    <StudioSplit reader={reader} t={t} original={
      <section className="ocr-panel ocr-source" aria-label={t('Document preview')}>
        <div className="ocr-panel-header"><div className="ocr-panel-title"><span className="ocr-icon"><FileText size={16}/></span><strong>{t('Original document')}</strong></div><span className="ocr-format">{file ? (isImage ? t('IMAGE') : 'PDF') : t('NO FILE')}</span></div>
        <div className={`ocr-preview-area ${file ? 'ocr-preview-loaded' : 'ocr-preview-empty'}${dragging ? ' ocr-dropzone-active' : ''}`} onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
          {!file && <div className="ocr-dropzone">
            <div className="ocr-upload-icon"><FileUp size={24}/><span><Sparkles size={13}/></span></div>
            <h2>{t('Start with a document')}</h2>
            <p>{t('Drag and drop a file here, or choose one from your device.')}</p>
          </div>}
          <div className="ocr-source-controls">
            <label className="ocr-model">
              <span>{t('OCR model')}{catalog && <small aria-hidden="true"> ({catalog.count})</small>}</span>
              <select value={mode} disabled={running} onChange={event => {
                setMode(event.target.value)
                setError(null)
              }}>
                <option value="">{t('Automatic')}</option>
                {catalog?.modes.map(option => {
                  const translation = OCR_MODE_LABELS[option.name]
                  return <option key={option.name} value={option.name}
                    disabled={!option.installed || Boolean(file && !supportsFile(option, file))}>
                    {translation ? t(translation) : option.name}
                    {!option.installed && ` · ${t('Not installed')}`}
                  </option>
                })}
              </select>
            </label>
            <button className="ocr-primary ocr-choose-file" type="button" onClick={() => input.current?.click()}>
              <FileUp size={16}/>{t(file ? 'Replace file' : 'Choose file')}
            </button>
            <button className="ocr-run" type="button" disabled={!file || running} onClick={runOcr} aria-label={t('Run OCR')}>
              <ScanText size={16}/><span>{t('Run OCR')}</span>
            </button>
          </div>
          {!file && <small className="ocr-upload-formats">{t('PDF, PNG, JPEG or WebP · up to 25 MB')}</small>}
          {file && preview && isImage && <div className="ocr-image-scroll"><img src={preview} alt={t('Uploaded document preview')} style={{ width: `${zoom}%` }}/></div>}
          {file && preview && !isImage && <Suspense fallback={<p role="status">{t('Loading PDF page…')}</p>}>
            <OcrPdfLocation key={preview} url={preview} reader={reader} t={t}/>
          </Suspense>}
        </div>
        <div className="ocr-panel-footer">{file ? <><div className="ocr-filename"><FileImage size={15}/><span title={file.name}>{file.name}</span><small>{(file.size / 1024 / 1024).toFixed(2)} MB</small></div><div className="ocr-file-controls">{isImage && <><button type="button" aria-label={t('Zoom out')} onClick={() => setZoom(value => Math.max(50, value - 25))} disabled={zoom <= 50}><ZoomOut size={16}/></button><span>{zoom}%</span><button type="button" aria-label={t('Zoom in')} onClick={() => setZoom(value => Math.min(200, value + 25))} disabled={zoom >= 200}><ZoomIn size={16}/></button></>}<button type="button" aria-label={t('Remove file')} onClick={clearFile}><X size={16}/></button></div></> : <span>{t('No document selected')}</span>}</div>
      </section>
    }>
      <section className="ocr-panel ocr-output" aria-label={t('OCR result')}>
        <div className="ocr-panel-header"><div className="ocr-panel-title"><span className="ocr-icon ocr-icon-result"><ScanText size={16}/></span><strong>{t('Extracted content')}</strong></div>{outputMode !== 'data' && <div className="ocr-actions"><button type="button" onClick={copyContent} disabled={!content.trim()} aria-label={t('Copy result')}>{copyState === 'copied' ? <Check size={15}/> : <Copy size={15}/>}<span>{t(copyState === 'copied' ? 'Copied' : 'Copy')}</span></button><button type="button" onClick={downloadContent} disabled={!content.trim()} aria-label={t('Download Markdown')}><ArrowDownToLine size={15}/><span>{t('Export')}</span></button></div>}</div>
        {file && result && onSave && <div className="ocr-output-actions">
          <button className="knowledge-button" type="button" disabled={running} onClick={() => save(false)}>{t('Save to library')}</button>
          {!isImage && <button className="ocr-primary" type="button" disabled={running} onClick={() => save(true)}>{t('Chat with PDF')}</button>}
        </div>}
        <div className="ocr-tabs" role="group" aria-label={t('OCR result')}>
          <button type="button" aria-pressed={outputMode !== 'data'}
            onClick={() => setOutputMode(content.trim() ? 'view' : 'edit')}>Markdown</button>
          <button type="button" aria-pressed={outputMode === 'data'} onClick={() => setOutputMode('data')}
            disabled={running || !content.trim()}>{t('Structured data')}</button>
        </div>
        <div className="ocr-editor-wrap">
          {running && <p role="status" className="ocr-status">{t('Running OCR…')}</p>}
          {outputMode === 'view' && (
            <article className="ocr-markdown" aria-label={t('Markdown preview')} tabIndex={0}>
              <Markdown remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeRaw, [rehypeSanitize, MARKDOWN_SCHEMA], rehypeKatex]}
                components={markdownComponents}>{content}</Markdown>
            </article>
          )}
          {outputMode === 'edit' && (
            <textarea readOnly={running} aria-label={t('Markdown result')} value={content}
              onChange={event => { setContent(event.target.value); locate(null); setCopyState('idle'); extraction.reset() }}
              placeholder={running ? undefined : t('OCR results will appear here. You can also enter Markdown manually.')} spellCheck={false}/>
          )}
          {outputMode === 'data' && <OcrExtractionPanel extraction={extraction} markdown={content}
            filename={file?.name} locations={locations} reader={reader} disabled={running} t={t}/>}
        </div>
        <div className="ocr-panel-footer">
          <button type="button" className="knowledge-link" disabled={running || (outputMode === 'edit' && !content.trim())}
            onClick={() => setOutputMode(outputMode === 'edit' ? 'view' : 'edit')}>{t(outputMode === 'edit' ? 'View' : 'Edit')}</button>
          <span role="status">{result ? <>{result.is_mock && <strong>{t('Sample result')} · </strong>}{result.engine} · {t('Pages')} {result.pages}</> : !running && t('Manual editing available')}</span><span>{content.length} {t('characters')}</span></div>
        {copyState === 'error' && <p className="ocr-copy-error" role="alert">{t('Unable to copy. Please copy the text manually.')}</p>}
      </section>
    </StudioSplit>
  </section>
}
