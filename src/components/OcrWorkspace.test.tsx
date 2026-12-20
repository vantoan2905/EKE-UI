// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OcrWorkspace } from './OcrWorkspace'

const modes = [
  { name: 'mineru', installed: true, file_types: ['pdf', 'image'] },
  { name: 'marker', installed: true, file_types: ['pdf'] },
  { name: 'tesseract', installed: true, file_types: ['image'] },
  { name: 'paddleocr', installed: false, file_types: ['image'] },
]

const pdf = vi.hoisted(() => ({
  getPage: vi.fn(async () => ({
    getViewport: () => ({ width: 600, height: 800 }),
    render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
  })),
}))
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({
    promise: Promise.resolve({ numPages: 2, getPage: pdf.getPage }),
    destroy: vi.fn().mockResolvedValue(undefined),
  }),
}))

function stubOcrFetch(upload = vi.fn()) {
  vi.stubGlobal('fetch', (url: string, options: RequestInit) => {
    if (url.endsWith('/ocr/modes')) {
      return Promise.resolve({ ok: true, json: async () => ({ count: modes.length, modes }) })
    }
    return upload(url, options)
  })
}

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
  stubOcrFetch(fetchMock)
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
  expect(await screen.findByRole('heading', { name: 'Sample' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Edit' }))
  await user.type(screen.getByDisplayValue('# Sample'), ' edit')
  expect(screen.getByDisplayValue('# Sample edit')).toBeTruthy()
})

it('uploads an image to the Markdown endpoint and renders the MinerU result', async () => {
  const user = userEvent.setup()
  sessionStorage.setItem('eke-ops-access-token-v1', 'test')
  const markdown = '# Recognized text\n\n<table><tr><th>Total</th></tr><tr><td onclick="alert(1)">750</td></tr></table>\n\n<script>alert(1)</script>'
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true, json: async () => ({ markdown, engine: 'mineru', pages: 1, is_mock: false }),
  })
  stubOcrFetch(fetchMock)
  render(<OcrWorkspace t={key => key} />)
  await user.upload(screen.getByLabelText('Choose a document'), new File(['scan'], 'scan.png', { type: 'image/png' }))
  await screen.findByRole('option', { name: 'MinerU GPU' })
  await user.selectOptions(screen.getByRole('combobox', { name: 'OCR model' }), 'mineru')
  await user.click(screen.getByRole('button', { name: 'Run OCR' }))
  expect(fetchMock.mock.calls[0][0]).toMatch(/\/ocr\/markdown\?engine=mineru$/)
  expect(await screen.findByRole('heading', { name: 'Recognized text' })).toBeTruthy()
  expect(screen.getByRole('columnheader', { name: 'Total' })).toBeTruthy()
  expect(screen.getByRole('cell', { name: '750' }).hasAttribute('onclick')).toBe(false)
  expect(screen.getByRole('article').querySelector('script')).toBeNull()
  expect(screen.getByText('mineru · Pages 1')).toBeTruthy()
  expect(screen.queryByText('Sample result')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Edit' }))
  expect((screen.getByLabelText('Markdown result') as HTMLTextAreaElement).value).toBe(markdown)
})

it('renders formulas and loads only stored images while preserving the Markdown source', async () => {
  const user = userEvent.setup()
  sessionStorage.setItem('eke-ops-access-token-v1', 'test')
  const imagePath = '/ocr/images/67359630-aef4-4311-9c85-a1b886813019'
  const source = '# Output\n\nFormula $x^2$.\n\n![Figure](images/a.png)\n\n![Remote](https://example.test/a.png)'
  const fetchMock = vi.fn(async (url: string) => url.endsWith(imagePath)
    ? { ok: true, blob: async () => new Blob(['image'], { type: 'image/png' }) }
    : { ok: true, json: async () => ({
        markdown: source, engine: 'mineru', pages: 1, is_mock: false,
        image_urls: { 'images/a.png': imagePath },
      }) })
  stubOcrFetch(fetchMock)
  render(<OcrWorkspace t={key => key} />)
  await user.upload(screen.getByLabelText('Choose a document'), new File(['pdf'], 'scan.pdf', { type: 'application/pdf' }))
  await user.click(screen.getByRole('button', { name: 'Run OCR' }))
  expect(await screen.findByRole('img', { name: 'Figure' })).toBeTruthy()
  expect(screen.getByRole('article').querySelector('.katex')).toBeTruthy()
  expect(screen.queryByRole('img', { name: 'Remote' })).toBeNull()
  expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining(imagePath), expect.objectContaining({
    headers: { Authorization: 'Bearer test' },
  }))
  await user.click(screen.getByRole('button', { name: 'Edit' }))
  expect((screen.getByLabelText('Markdown result') as HTMLTextAreaElement).value).toBe(source)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:document')
})

it('resets an incompatible model when the file type changes', async () => {
  const user = userEvent.setup()
  sessionStorage.setItem('eke-ops-access-token-v1', 'test')
  stubOcrFetch()
  render(<OcrWorkspace t={key => key} />)
  const picker = screen.getByRole<HTMLSelectElement>('combobox', { name: 'OCR model' })
  const upload = screen.getByLabelText('Choose a document')
  await screen.findByRole('option', { name: 'Tesseract' })
  expect(screen.getByRole<HTMLOptionElement>('option', { name: /PaddleOCR/ }).disabled).toBe(true)
  await user.upload(upload, new File(['scan'], 'scan.png', { type: 'image/png' }))
  await user.selectOptions(picker, 'tesseract')
  expect(picker.value).toBe('tesseract')
  await user.upload(upload, new File(['pdf'], 'scan.pdf', { type: 'application/pdf' }))
  expect(picker.value).toBe('')
  expect(screen.getByRole<HTMLOptionElement>('option', { name: 'Tesseract' }).disabled).toBe(true)
  expect(screen.getByRole<HTMLOptionElement>('option', { name: 'Marker PDF' }).disabled).toBe(false)
})

it('locates repeated output text on the correct PDF page and clears stale highlights after editing', async () => {
  const user = userEvent.setup()
  sessionStorage.setItem('eke-ops-access-token-v1', 'test')
  const markdown = '# Report 📄\n\nRepeated text\n\nRepeated text'
  const start = markdown.indexOf('Repeated text')
  const last = markdown.lastIndexOf('Repeated text')
  stubOcrFetch(vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      markdown, engine: 'mineru', pages: 2, is_mock: false,
      source_locations: [
        { start, end: start + 13, page: 1, bbox: [0.125, 0.25, 0.5, 0.5] },
        { start: last, end: markdown.length, page: 2, bbox: [0.25, 0.5, 0.75, 0.625] },
      ],
    }),
  }))
  render(<OcrWorkspace t={key => key} />)
  await user.upload(screen.getByLabelText('Choose a document'), new File(['pdf'], 'report.pdf', { type: 'application/pdf' }))
  await user.click(screen.getByRole('button', { name: 'Run OCR' }))
  const [first, second] = await screen.findAllByText('Repeated text')
  await user.click(second)
  const box = await screen.findByRole('img', { name: 'Highlighted source text' }) as HTMLElement
  expect(pdf.getPage).toHaveBeenLastCalledWith(2)
  expect(box.style.top).toBe('50%')
  first.focus()
  await user.keyboard('{Enter}')
  expect((await screen.findByRole('img', { name: 'Highlighted source text' }) as HTMLElement).style.top).toBe('25%')
  expect(pdf.getPage).toHaveBeenLastCalledWith(1)

  await user.click(screen.getByRole('button', { name: 'Edit' }))
  const editor = screen.getByRole('textbox', { name: 'Markdown result' }) as HTMLTextAreaElement
  expect(editor.value).toBe(markdown)
  await user.type(editor, ' edited')
  await user.click(screen.getByRole('button', { name: 'View' }))
  await user.click(screen.getByText('Repeated text'))
  expect(screen.getByTitle('Uploaded PDF preview')).toBeTruthy()
})

it('allows retry after a failure and cancels when the file is removed', async () => {
  const user = userEvent.setup()
  sessionStorage.setItem('eke-ops-access-token-v1', 'test')
  const fetchMock = vi.fn().mockResolvedValueOnce({ ok: false, status: 503 })
    .mockImplementationOnce(() => new Promise(() => {}))
  stubOcrFetch(fetchMock)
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

it('extracts structured fields, highlights the source PDF, and invalidates data after an edit', async () => {
  const user = userEvent.setup()
  sessionStorage.setItem('eke-ops-access-token-v1', 'test')
  const evidence = 'Total: 750 VND'
  const markdown = '# Invoice 📄\n\n' + evidence
  const start = markdown.indexOf('750 VND')
  const fetchMock = vi.fn(async (url: string, _options: RequestInit) => url.endsWith('/ocr/extract') ? {
    ok: true, json: async () => ({
      model: 'local-model', discarded: 1,
      fields: [{ name: 'total', value: '750 VND', evidence, start, end: markdown.length }],
    }),
  } : {
    ok: true, json: async () => ({
      markdown, engine: 'mineru', pages: 2, is_mock: false,
      source_locations: [{ start: markdown.indexOf(evidence), end: markdown.length, page: 2, bbox: [0.1, 0.5, 0.7, 0.6] }],
    }),
  })
  stubOcrFetch(fetchMock)
  render(<OcrWorkspace t={key => key} />)
  await user.upload(screen.getByLabelText('Choose a document'), new File(['pdf'], 'invoice.pdf', { type: 'application/pdf' }))
  await user.click(screen.getByRole('button', { name: 'Run OCR' }))
  await screen.findByRole('heading', { name: 'Invoice 📄' })
  await user.click(screen.getByRole('button', { name: 'Structured data' }))
  await user.click(screen.getByRole('button', { name: 'Extract fields' }))
  const field = await screen.findByRole('button', { name: /total, 750 VND/i })
  const [url, options] = fetchMock.mock.calls[1]
  expect(url).toMatch(/\/ocr\/extract$/)
  expect(JSON.parse(options.body as string)).toEqual({ markdown })
  expect(options.headers).toEqual({ Authorization: 'Bearer test', 'Content-Type': 'application/json' })
  expect(screen.getByText('Unverified fields omitted (1)')).toBeTruthy()
  await user.click(field)
  expect(await screen.findByRole('img', { name: 'Highlighted source text' })).toBeTruthy()
  expect(pdf.getPage).toHaveBeenLastCalledWith(2)
  expect((screen.getByRole('button', { name: 'Export JSON' }) as HTMLButtonElement).disabled).toBe(false)
  await user.click(screen.getByRole('button', { name: 'Edit' }))
  expect((screen.getByLabelText('Markdown result') as HTMLTextAreaElement).value).toBe(markdown)
  await user.type(screen.getByLabelText('Markdown result'), ' changed')
  await user.click(screen.getByRole('button', { name: 'Structured data' }))
  expect(screen.queryByRole('button', { name: /total, 750 VND/i })).toBeNull()
  expect((screen.getByRole('button', { name: 'Export JSON' }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByTitle('Uploaded PDF preview')).toBeTruthy()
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
