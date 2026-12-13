import { TOKEN_KEY } from './auth'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')

export class OcrError extends Error {
  constructor(public status: number) { super(`OCR request failed: ${status}`) }
}

export async function recognizeImage(file: File, signal: AbortSignal): Promise<string> {
  const token = sessionStorage.getItem(TOKEN_KEY)
  if (!token) throw new OcrError(401)
  const body = new FormData()
  body.append('file', file)
  const response = await fetch(`${API_BASE_URL}/ocr/recognize`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body, signal,
  })
  if (!response.ok) throw new OcrError(response.status)
  const result: unknown = await response.json()
  if (!result || typeof result !== 'object' || !('text' in result) || typeof result.text !== 'string') throw new OcrError(502)
  return result.text
}
