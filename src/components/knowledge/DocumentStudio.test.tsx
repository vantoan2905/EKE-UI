// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { knowledgeApi, KnowledgeApiError, type Identity, type Version } from '../../lib/knowledgeApi'
import { DocumentDetails } from './DocumentDetails'

const identity: Identity = {
  user_id: 'reader', organization_id: 'org', role: 'Employee',
  projects: [], departments: [], capabilities: [], workspaces: [],
}
const version: Version = {
  document_id: 'invoice', id: 'v1', number: 1, status: 'ready', revision: 1, created_at: '2026-01-10',
  author_user_id: 'writer', parent_id: null, filename: null, media_type: null, can_write: false,
  engine: 'mineru', pages: 2, job_id: null, job_error: null, is_mock: false, image_urls: {},
  markdown: 'Total: 750 VND', raw_markdown: 'Total: 750 VND', source_locations: [],
  fields: [
    { name: 'total', value: '750 VND', start: 7, end: 14, evidence: 'Total: 750 VND' },
    { name: 'currency', value: 'VND', start: 0, end: 0, evidence: '' },
  ],
}
const newer = { ...version, id: 'v2', number: 2, markdown: 'Total: 800 VND', fields: [] }

function openDocument(versionId = 'v1') {
  vi.spyOn(knowledgeApi, 'document').mockResolvedValue({
    id: 'invoice', title: 'Invoice', version: 2, classification: 'internal', document_type: 'invoice',
    tags: [], workspace_id: 'office', current_version_id: 'v2', latest_status: 'ready',
    latest_version_id: 'v2', can_write: false, can_manage_access: false,
  })
  vi.spyOn(knowledgeApi, 'versions').mockResolvedValue([newer, version])
  const load = vi.spyOn(knowledgeApi, 'version').mockImplementation(async (_, id) => {
    if (id === 'v1') return version
    if (id === 'v2') return newer
    throw new KnowledgeApiError(404)
  })
  render(<DocumentDetails selection={{ documentId: 'invoice', versionId }}
    identity={identity} onBack={() => {}} t={key => key}/>)
  return load
}

afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('keeps the selected field when returning from Markdown evidence and labels missing sources', async () => {
  const user = userEvent.setup()
  openDocument()
  await user.click(await screen.findByRole('button', { name: /Structured data/ }))
  const field = screen.getByRole('button', { name: 'Total, 750 VND, Markdown source' })
  await user.click(field)
  expect(screen.getByRole('mark').textContent).toBe(version.raw_markdown)
  await user.click(screen.getByRole('button', { name: 'Results' }))
  expect(field.getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole<HTMLButtonElement>('button', { name: /No source available/ }).disabled).toBe(true)
})

it('keeps a historical version and the conversation when opening an inline citation', async () => {
  const user = userEvent.setup()
  const ask = vi.spyOn(knowledgeApi, 'ask').mockResolvedValue({
    answer_mode: 'slm', answer: '750 VND [S2].', citations: [{
      document_id: 'invoice', version_id: 'v1', title: 'Invoice', chunk_id: 'line-1',
      version: 1, quote: version.markdown, reference: 'S2', source_locations: [],
    }],
  })
  openDocument()
  await screen.findByRole('article')
  await user.click(screen.getByRole('button', { name: 'Chat with PDF' }))
  await user.type(screen.getByLabelText('Enter your question'), 'How much?')
  await user.selectOptions(screen.getByLabelText('Answer model'), 'slm')
  await user.click(screen.getByRole('button', { name: 'Ask document' }))
  expect(ask).toHaveBeenCalledWith('How much?', 'invoice', 'v1', 'slm', expect.anything())
  await user.click(await screen.findByRole('button', { name: '[1] · Source' }))
  expect(screen.getByRole('mark').textContent).toBe(version.markdown)
  await user.click(screen.getByRole('button', { name: 'Results' }))
  expect(screen.getByText('How much?')).toBeTruthy()
  expect(screen.getByLabelText<HTMLSelectElement>('Version').value).toBe('v1')
})

it('does not redirect evidence from an inaccessible version to the latest version', async () => {
  const load = openDocument('private')
  expect((await screen.findByRole('alert')).textContent).toBe('Document access denied or unavailable.')
  expect(load).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('article')).toBeNull()
})

it('compares two revisions and shows only changed Markdown or fields', async () => {
  const user = userEvent.setup()
  openDocument('v2')
  await user.click(await screen.findByRole('button', { name: 'Compare versions' }))
  expect(await screen.findByText('Added · v2')).toBeTruthy()
  expect(screen.getByText('Removed · v1')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Structured data' }))
  expect(screen.queryByText('Added · v2')).toBeNull()
  expect(screen.getByText('Removed · v1')).toBeTruthy()
})
