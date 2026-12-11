import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { ArrowDownToLine, Check, Copy, FileImage, FileText, FileUp, ScanText, Sparkles, X, ZoomIn, ZoomOut } from 'lucide-react'
import type { TranslationKey } from '../lib/i18n'
import { OcrError, recognizeImage } from '../lib/ocr'

type Translator = (key: TranslationKey) => string
const MAX_FILE_SIZE = 25 * 1024 * 1024
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

export function OcrWorkspace({ t }: { t: Translator }) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [content, setContent] = useState('')
  const [zoom, setZoom] = useState(100)
  const [error, setError] = useState<TranslationKey | null>(null)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle')
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const request = useRef<AbortController | null>(null)
  const [running, setRunning] = useState(false)
  useEffect(() => () => { request.current?.abort() }, [])

  useEffect(() => {
    if (!file) { setPreview(''); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  function selectFile(next: File | undefined) {
    if (!next) return
    const isPdf = next.type === 'application/pdf' || (next.type === '' && next.name.toLowerCase().endsWith('.pdf'))
    const isImage = IMAGE_TYPES.includes(next.type)
    if (!isPdf && !isImage) { setError('Choose a PDF, PNG, JPEG, or WebP file.'); return }
    if (next.size > MAX_FILE_SIZE) { setError('The file must be 25 MB or smaller.'); return }
    request.current?.abort(); request.current = null; setRunning(false)
    setFile(next); setContent(''); setZoom(100); setError(null); setCopyState('idle')
  }
  function onFile(event: ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0])
    event.target.value = ''
  }
  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault(); setDragging(false); selectFile(event.dataTransfer.files[0])
  }
  function clearFile() { request.current?.abort(); request.current = null; setRunning(false); setFile(null); setContent(''); setError(null); setZoom(100); setCopyState('idle') }
  async function runOcr() {
    if (!file || !IMAGE_TYPES.includes(file.type) || running) return
    const current = new AbortController()
    request.current = current
    setRunning(true); setError(null); setCopyState('idle')
    try {
      const text = await recognizeImage(file, current.signal)
      if (request.current === current) setContent(text)
    } catch (cause) {
      if (!current.signal.aborted && request.current === current) {
        setError(cause instanceof OcrError && cause.status === 401 ? 'Your session expired. Please sign in again.' : cause instanceof OcrError && cause.status === 503 ? 'OCR engine is unavailable.' : 'Unable to recognize this image. Please try again.')
      }
    } finally {
      if (request.current === current) { request.current = null; setRunning(false) }
    }
  }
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
  const isImage = file ? IMAGE_TYPES.includes(file.type) : false

  return <section className="ocr-workspace" aria-label={t('OCR workspace')}>
    <header className="ocr-heading">
      <div className="ocr-heading-title"><ScanText size={18} aria-hidden="true"/><h1>{t('OCR workspace')}</h1></div>
      <div className="ocr-heading-actions"><span className="ocr-status"><span className="ocr-status-dot"/><span className="ocr-status-label">{t(running ? 'Recognizing image...' : 'Image OCR')}</span></span><button className="ocr-primary" type="button" onClick={() => input.current?.click()}><FileUp size={16}/>{t(file ? 'Replace file' : 'Choose file')}</button><button className="ocr-run" type="button" disabled={!file || !IMAGE_TYPES.includes(file.type) || running} onClick={runOcr} aria-label={t('Run OCR')}><ScanText size={16}/><span>{t(running ? 'Recognizing image...' : 'Run OCR')}</span></button></div>
      <input ref={input} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" onChange={onFile} aria-label={t('Choose a document')} hidden/>
    </header>
    {error && <p className="ocr-error" role="alert">{t(error)}</p>}
    {file && !isImage && <p className="ocr-error" role="status">{t('OCR currently supports images only; PDFs can still be previewed.')}</p>}
    <div className="ocr-panels">
      <section className="ocr-panel ocr-source" aria-label={t('Document preview')}>
        <div className="ocr-panel-header"><div className="ocr-panel-title"><span className="ocr-icon"><FileText size={16}/></span><strong>{t('Original document')}</strong></div><span className="ocr-format">{file ? (isImage ? t('IMAGE') : 'PDF') : t('NO FILE')}</span></div>
        <div className={'ocr-preview-area ' + (file ? 'ocr-preview-loaded' : '')} onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
          {!file ? <div className={'ocr-dropzone ' + (dragging ? 'ocr-dropzone-active' : '')}><div className="ocr-upload-icon"><FileUp size={24}/><span><Sparkles size={13}/></span></div><h2>{t('Start with a document')}</h2><p>{t('Drag and drop a file here, or choose one from your device.')}</p><button type="button" onClick={() => input.current?.click()}>{t('Browse files')}</button><small>{t('PDF, PNG, JPEG or WebP · up to 25 MB')}</small></div> : preview && (isImage ? <div className="ocr-image-scroll"><img src={preview} alt={t('Uploaded document preview')} style={{ width: `${zoom}%` }}/></div> : <iframe className="ocr-pdf" src={preview} title={t('Uploaded PDF preview')}/>)}
        </div>
        <div className="ocr-panel-footer">{file ? <><div className="ocr-filename"><FileImage size={15}/><span title={file.name}>{file.name}</span><small>{(file.size / 1024 / 1024).toFixed(2)} MB</small></div><div className="ocr-file-controls">{isImage && <><button type="button" aria-label={t('Zoom out')} onClick={() => setZoom(value => Math.max(50, value - 25))} disabled={zoom <= 50}><ZoomOut size={16}/></button><span>{zoom}%</span><button type="button" aria-label={t('Zoom in')} onClick={() => setZoom(value => Math.min(200, value + 25))} disabled={zoom >= 200}><ZoomIn size={16}/></button></>}<button type="button" aria-label={t('Remove file')} onClick={clearFile}><X size={16}/></button></div></> : <span>{t('No document selected')}</span>}</div>
      </section>
      <section className="ocr-panel ocr-output" aria-label={t('OCR result')}>
        <div className="ocr-panel-header"><div className="ocr-panel-title"><span className="ocr-icon ocr-icon-result"><ScanText size={16}/></span><strong>{t('Extracted content')}</strong></div><div className="ocr-actions"><button type="button" onClick={copyContent} disabled={!content.trim()} aria-label={t('Copy result')}>{copyState === 'copied' ? <Check size={15}/> : <Copy size={15}/>}<span>{t(copyState === 'copied' ? 'Copied' : 'Copy')}</span></button><button type="button" onClick={downloadContent} disabled={!content.trim()} aria-label={t('Download Markdown')}><ArrowDownToLine size={15}/><span>{t('Export')}</span></button></div></div>
        <div className="ocr-tabs"><span className="ocr-tab-active">Markdown</span><span>{t('Editable')}</span></div>
        <div className="ocr-editor-wrap"><textarea aria-label={t('Markdown result')} disabled={running} value={content} onChange={event => { setContent(event.target.value); setCopyState('idle') }} placeholder={t('OCR results will appear here. You can also enter Markdown manually.')} spellCheck={false}/></div>
        <div className="ocr-panel-footer"><span>{t('Manual editing available')}</span><span>{content.length} {t('characters')}</span></div>
        {copyState === 'error' && <p className="ocr-copy-error" role="alert">{t('Unable to copy. Please copy the text manually.')}</p>}
      </section>
    </div>
  </section>
}
