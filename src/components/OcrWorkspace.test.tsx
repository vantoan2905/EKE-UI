// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OcrWorkspace } from './OcrWorkspace'

beforeEach(() => {
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:document') })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
})
afterEach(() => { cleanup(); sessionStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('previews a selected document, allows manual editing, and clears the file', async () => {
  const user = userEvent.setup()
  render(<OcrWorkspace t={key => key} />)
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

it('uploads with the session token and labels editable sample Markdown', async () => {
  const user = userEvent.setup()
  sessionStorage.setItem('eke-ops-access-token-v1', 'test')
  const fetchMock = vi.fn(async (_url: string, _options: RequestInit) => ({
    ok: true, json: async () => ({ markdown: '# Sample', engine: 'mock', pages: 2, is_mock: true }),
  }))
  vi.stubGlobal('fetch', fetchMock)
  render(<OcrWorkspace t={key => key} />)
  const file = new File(['pdf'], 'scan.pdf', { type: 'application/pdf' })
  await user.upload(screen.getByLabelText('Choose a document'), file)
  await user.click(screen.getByRole('button', { name: 'Run OCR' }))
  const [url, options] = fetchMock.mock.calls[0]
  expect(url).toMatch(/\/ocr\/markdown$/)
  expect(options.method).toBe('POST')
  expect(options.headers).toEqual({ Authorization: 'Bearer test' })
  expect((options.body as FormData).get('file')).toBe(file)
  expect(await screen.findByText(/Sample result/)).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Sample' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Edit' }))
  await user.type(screen.getByDisplayValue('# Sample'), ' edit')
  expect(screen.getByDisplayValue('# Sample edit')).toBeTruthy()
})

it('sends images to the recognize endpoint and shows the text', async () => {
  const user = userEvent.setup()
  sessionStorage.setItem('eke-ops-access-token-v1', 'test')
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ text: 'Recognized text' }) })
  vi.stubGlobal('fetch', fetchMock)
  render(<OcrWorkspace t={key => key} />)
  await user.upload(screen.getByLabelText('Choose a document'), new File(['scan'], 'scan.png', { type: 'image/png' }))
  await user.click(screen.getByRole('button', { name: 'Run OCR' }))
  expect(fetchMock.mock.calls[0][0]).toMatch(/\/ocr\/recognize$/)
  expect((await screen.findByRole('article')).textContent).toBe('Recognized text')
})

it('allows retry after a failure and cancels when the file is removed', async () => {
  const user = userEvent.setup()
  sessionStorage.setItem('eke-ops-access-token-v1', 'test')
  const fetchMock = vi.fn().mockResolvedValueOnce({ ok: false, status: 503 })
    .mockImplementationOnce(() => new Promise(() => {}))
  vi.stubGlobal('fetch', fetchMock)
  render(<OcrWorkspace t={key => key} />)
  await user.upload(screen.getByLabelText('Choose a document'), new File(['x'], 'scan.png', { type: 'image/png' }))
  const run = screen.getByRole('button', { name: 'Run OCR' }) as HTMLButtonElement
  await user.click(run)
  expect(screen.getByRole('alert').textContent).toContain('unavailable')
  await user.click(run)
  expect(run.disabled).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Remove file' }))
  expect(fetchMock.mock.calls[1][1].signal.aborted).toBe(true)
})

it('preserves Markdown across views and renders tables without loading remote images', async () => {
  const user = userEvent.setup()
  render(<OcrWorkspace t={key => key} />)
  const source = '<!-- page 1 -->\n\n| Item | Total |\n| --- | ---: |\n| Paper | **750** |\n\n![scan](https://example.com/a.png)'
  await user.click(screen.getByLabelText('Markdown result'))
  await user.paste(source)
  await user.click(screen.getByRole('button', { name: 'View' }))
  expect(screen.getByRole('columnheader', { name: 'Total' })).toBeTruthy()
  expect(screen.getByRole('cell', { name: '750' }).querySelector('strong')).toBeTruthy()
  expect(screen.queryByRole('img')).toBeNull()
  expect(screen.getByRole('article').textContent).not.toContain('page 1')
  await user.click(screen.getByRole('button', { name: 'Edit' }))
  expect((screen.getByLabelText('Markdown result') as HTMLTextAreaElement).value).toBe(source)
})
