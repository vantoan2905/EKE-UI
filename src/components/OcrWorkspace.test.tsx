// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OcrWorkspace } from './OcrWorkspace'

beforeEach(() => {
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:document') })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('previews a selected document, allows manual editing, and clears the file', async () => {
  const user = userEvent.setup()
  render(<OcrWorkspace t={key => key} />)
  expect(screen.getByText('OCR not connected')).toBeTruthy()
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
