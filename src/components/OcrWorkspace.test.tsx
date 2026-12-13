// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OcrWorkspace } from './OcrWorkspace'
import { TOKEN_KEY } from '../lib/auth'

beforeEach(() => {
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:document') })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
})
afterEach(() => { cleanup(); sessionStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('previews a selected document, allows manual editing, and clears the file', async () => {
  const user = userEvent.setup()
  render(<OcrWorkspace t={key => key} />)
  expect(screen.getByText('Image OCR')).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Run OCR' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('button', { name: 'Download Markdown' }) as HTMLButtonElement).disabled).toBe(true)
  await user.upload(screen.getByLabelText('Choose a document'), new File(['sample'], 'scan.png', { type: 'image/png' }))
  expect(screen.getByAltText('Uploaded document preview').getAttribute('src')).toBe('blob:document')
  await user.type(screen.getByLabelText('Markdown result'), 'Manual result')
  expect((screen.getByRole('button', { name: 'Download Markdown' }) as HTMLButtonElement).disabled).toBe(false)
  await user.click(screen.getByRole('button', { name: 'Remove file' }))
  expect(screen.getByText('No document selected')).toBeTruthy()
  expect((screen.getByLabelText('Markdown result') as HTMLTextAreaElement).value).toBe('')
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:document')
})

it('rejects files larger than the configured limit', async () => {
  const user = userEvent.setup()
  render(<OcrWorkspace t={key => key} />)
  const file = new File(['x'], 'large.pdf', { type: 'application/pdf' })
  Object.defineProperty(file, 'size', { value: 26 * 1024 * 1024 })
  await user.upload(screen.getByLabelText('Choose a document'), file)
  expect(screen.getByRole('alert').textContent).toBe('The file must be 25 MB or smaller.')
  expect(screen.getByText('No document selected')).toBeTruthy()
})


it('uploads the selected image with the session token and displays OCR text', async () => {
  const user = userEvent.setup()
  sessionStorage.setItem(TOKEN_KEY, 'test-token')
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ text: 'Recognized text' }) })
  vi.stubGlobal('fetch', fetchMock)
  render(<OcrWorkspace t={key => key} />)
  await user.upload(screen.getByLabelText('Choose a document'), new File(['scan'], 'scan.png', { type: 'image/png' }))
  await user.click(screen.getByRole('button', { name: 'Run OCR' }))
  expect((screen.getByLabelText('Markdown result') as HTMLTextAreaElement).value).toBe('Recognized text')
  expect(fetchMock).toHaveBeenCalledWith('/api/ocr/recognize', expect.objectContaining({ method: 'POST', headers: { Authorization: 'Bearer test-token' }, body: expect.any(FormData) }))
})

it('keeps PDF preview but disables recognition', async () => {
  const user = userEvent.setup()
  render(<OcrWorkspace t={key => key} />)
  await user.upload(screen.getByLabelText('Choose a document'), new File(['pdf'], 'scan.pdf', { type: 'application/pdf' }))
  expect((screen.getByRole('button', { name: 'Run OCR' }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText('OCR currently supports images only; PDFs can still be previewed.')).toBeTruthy()
})

it('reports unavailable OCR without overwriting manually edited text', async () => {
  const user = userEvent.setup()
  sessionStorage.setItem(TOKEN_KEY, 'test-token')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }))
  render(<OcrWorkspace t={key => key} />)
  await user.upload(screen.getByLabelText('Choose a document'), new File(['scan'], 'scan.png', { type: 'image/png' }))
  await user.type(screen.getByLabelText('Markdown result'), 'Draft')
  await user.click(screen.getByRole('button', { name: 'Run OCR' }))
  expect(screen.getByRole('alert').textContent).toBe('OCR engine is unavailable.')
  expect((screen.getByLabelText('Markdown result') as HTMLTextAreaElement).value).toBe('Draft')
})
