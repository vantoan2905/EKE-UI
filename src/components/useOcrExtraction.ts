import { useEffect, useRef, useState } from 'react'
import { API_BASE_URL, TOKEN_KEY } from '../lib/auth'
import type { TranslationKey } from '../lib/i18n'

export type ExtractedField = {
  name: string
  value: string
  evidence: string
  start: number
  end: number
}

type ExtractionResult = {
  model: string
  fields: ExtractedField[]
  discarded: number
}

const errors: Record<number, TranslationKey> = {
  401: 'Sign in again to run OCR.',
  422: 'Extraction requires 1–32,000 characters of Markdown.',
  503: 'Local SLM is unavailable. Start the extraction service and try again.',
  504: 'SLM extraction timed out. Please try again.',
}

export function useOcrExtraction() {
  const request = useRef<AbortController | null>(null)
  const [result, setResult] = useState<ExtractionResult | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<TranslationKey | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  function reset() {
    request.current?.abort()
    request.current = null
    setResult(null)
    setRunning(false)
    setError(null)
  }

  async function run(markdown: string) {
    if (request.current || !markdown.trim()) return
    const token = sessionStorage.getItem(TOKEN_KEY)
    if (!token) { setError('Sign in again to run OCR.'); return }
    if (markdown.length > 32000 && Array.from(markdown).length > 32000) {
      setError('Extraction requires 1–32,000 characters of Markdown.')
      return
    }
    const controller = new AbortController()
    request.current = controller
    setError(null)
    setRunning(true)
    setResult(null)
    try {
      const response = await fetch(`${API_BASE_URL}/ocr/extract`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ markdown }),
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      if (!response.ok) {
        setError(errors[response.status] ?? 'SLM extraction failed. Please try again.')
        return
      }
      const data: ExtractionResult = await response.json()
      if (controller.signal.aborted) return
      if (typeof data?.model !== 'string' || !Number.isInteger(data.discarded) || data.discarded < 0
        || !Array.isArray(data.fields) || !data.fields.every(field =>
          field && typeof field.name === 'string' && typeof field.value === 'string'
          && typeof field.evidence === 'string' && field.evidence.includes(field.value)
          && Number.isInteger(field.start) && Number.isInteger(field.end)
          && field.start >= 0 && field.end > field.start && field.end <= markdown.length
          && markdown.slice(field.start, field.end) === field.value
        )) throw new Error('Invalid extraction response')
      setResult(data)
    } catch {
      if (!controller.signal.aborted) setError('SLM extraction failed. Please try again.')
    } finally {
      if (request.current === controller) {
        request.current = null
        setRunning(false)
      }
    }
  }

  return { result, error, running, run, reset }
}

export type OcrExtractionState = ReturnType<typeof useOcrExtraction>
