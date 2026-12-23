// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear()
  window.history.replaceState(null, '', '/')
  const accounts = new Map<string, { email: string; display_name: string; id: string; password: string }>()
  vi.stubGlobal('fetch', vi.fn(async (url: string, options: RequestInit = {}) => {
    const body = options.body ? JSON.parse(options.body as string) : {}
    if (url === '/api/auth/register') {
      const account = { id: 'account', email: body.email, display_name: body.display_name, password: body.password }
      accounts.set(body.email, account)
      return { ok: true, status: 201, json: async () => account }
    }
    if (url === '/api/auth/login') {
      const account = accounts.get(body.email)
      if (!account || account.password !== body.password) return { ok: false, status: 401 }
      return { ok: true, status: 200, json: async () => ({ access_token: 'test-token', user: account }) }
    }
    if (url === '/api/auth/me') return { ok: true, status: 200, json: async () => ({ id: 'account', email: 'test@example.com', display_name: 'Minh' }) }
    if (url === '/api/identity/me') return { ok: true, status: 200, json: async () => ({
      user_id: 'member', organization_id: 'org', role: 'Knowledge Manager', departments: ['Finance'],
      projects: ['Atlas'], capabilities: ['document:read'], workspaces: [{ id: 'workspace', name: 'Finance workspace' }],
    }) }
    if (url === '/api/chat/ask') return { ok: true, status: 200, json: async () => ({
      answer: body.question === 'Permissions' ? 'Server evidence: access follows policy.' : 'Server evidence: Atlas project is active.',
      answer_mode: body.mode ?? 'openai', citations: [],
    }) }
    if (url === '/api/documents/search') return { ok: true, status: 200, json: async () => ({ documents: [], total: 7 }) }
    if (url === '/api/auth/logout') return { ok: true, status: 204 }
    if (url === '/api/auth/forgot-password') return { ok: true, status: 202, json: async () => ({ detail: 'issued' }) }
    if (url === '/api/auth/reset-password') return { ok: true, status: 200, json: async () => ({ detail: 'updated' }) }
    throw new Error(`Unexpected request ${url}`)
  }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })
async function renderApp() {
  const view = render(<App />)
  await waitFor(() => expect(screen.queryByText('Checking your session...')).toBeNull())
  await waitFor(() => expect(screen.queryByText('Loading workspace…')).toBeNull())
  return view
}
async function renderChat() {
  const view = await renderApp()
  await userEvent.click(screen.getByRole('button', { name: 'Chat' }))
  return view
}
function seedSession() {
  sessionStorage.setItem('eke-ops-access-token-v1', 'test-token')
}

it('remembers a paused background when switching from sign-in to the assistant', async () => {
  const user = userEvent.setup()
  const login = await renderApp()
  expect(login.container.querySelector('.galaxy canvas')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Pause visual effects' }))
  expect(login.container.querySelector('.galaxy canvas')).toBeNull()
  login.unmount()
  seedSession()
  const assistant = await renderChat()
  expect(assistant.container.querySelector('.galaxy canvas')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Play visual effects' }))
  expect(assistant.container.querySelector('.galaxy canvas')).toBeTruthy()
  await user.type(screen.getByLabelText('Enter your question'), 'Project Atlas{enter}')
  expect(assistant.container.querySelector('.galaxy')).toBeNull()
})

it('defaults to a static scene when the device requests reduced motion', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  const view = await renderApp()
  expect(view.container.querySelector('.galaxy canvas')).toBeNull()
  expect(screen.getByRole('button', { name: 'Play visual effects' })).toBeTruthy()
})

it('logs in, chats, creates and reopens a conversation, then logs out', async () => {
  const user = userEvent.setup()
  await renderApp()
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  await user.type(screen.getByLabelText('Email address'), 'minh@example.com')
  await user.type(screen.getByLabelText('Password', { exact: true }), 'example-pass')
  if (screen.queryByLabelText('Confirm password')) await user.type(screen.getByLabelText('Confirm password'), 'example-pass')
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  await user.type(screen.getByLabelText('Display name'), 'Minh')
  await user.click(screen.getByRole('button', { name: 'Finish setup' }))
  expect(vi.mocked(fetch).mock.calls.map(call => call[0])).toContain('/api/auth/register')
  expect(vi.mocked(fetch).mock.calls.map(call => call[0])).toContain('/api/auth/login')
  expect(sessionStorage.getItem('eke-ops-access-token-v1')).toBe('test-token')
  expect(screen.getByRole('heading', { name: 'Workspace overview' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Open chat' }))
  expect(screen.getByText(/Hello, Minh/)).toBeTruthy()
  await user.type(screen.getByLabelText('Enter your question'), 'Project Atlas{enter}')
  expect(await screen.findByText(/Server evidence: Atlas project is active/)).toBeTruthy()
  await user.click(screen.getByRole('button', { name: /new conversation/i }))
  expect(screen.getByRole('heading', { name: /Hello, Minh/ })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Project Atlas' }))
  expect(await screen.findByText(/Server evidence: Atlas project is active/)).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Account settings' }))
  await user.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(vi.mocked(fetch).mock.calls.map(call => call[0])).toContain('/api/auth/logout')
  expect(sessionStorage.getItem('eke-ops-access-token-v1')).toBeNull()
  expect(screen.getByLabelText('Email address')).toBeTruthy()
  expect(localStorage.getItem('eke-ops-demo-session-v1')).toBeNull()
  expect(localStorage.getItem('eke-ops-demo-chats-v1')).toBeNull()
})

it('switches language and remembers it after remount', async () => {
  const user = userEvent.setup()
  const view = await renderApp()
  await user.click(screen.getByRole('combobox', { name: 'Language / Ngôn ngữ' }))
  await user.click(screen.getByRole('option', { name: 'Tiếng Việt' }))
  expect(screen.getByLabelText('Địa chỉ email')).toBeTruthy()
  expect(document.documentElement.lang).toBe('vi')
  await user.click(screen.getByRole('button', { name: 'Đăng ký' }))
  await user.type(screen.getByLabelText('Địa chỉ email'), 'an@example.com')
  await user.type(screen.getByLabelText('Mật khẩu', { exact: true }), 'example-pass')
  if (screen.queryByLabelText('Xác nhận mật khẩu')) await user.type(screen.getByLabelText('Xác nhận mật khẩu'), 'example-pass')
  await user.click(screen.getByRole('button', { name: 'Tiếp tục' }))
  await user.type(screen.getByLabelText('Tên hiển thị'), 'An')
  await user.click(screen.getByRole('button', { name: 'Hoàn tất thiết lập' }))
  await user.click(screen.getByRole('button', { name: 'Trò chuyện' }))
  await user.click(screen.getByRole('button', { name: 'Tóm tắt các tài liệu hiện có' }))
  expect(await screen.findByText(/Server evidence: Atlas project is active/)).toBeTruthy()
  view.unmount()
  await renderApp()
  await user.click(screen.getByRole('button', { name: 'Trò chuyện' }))
  expect(screen.getByRole('button', { name: 'Cuộc trò chuyện mới' })).toBeTruthy()
  expect(localStorage.getItem('eke-ops-language-v1')).toBe('vi')
  await user.click(screen.getByRole('combobox', { name: 'Language / Ngôn ngữ' }))
  await user.click(screen.getByRole('option', { name: 'English' }))
  expect(screen.getByRole('button', { name: 'New conversation' })).toBeTruthy()
})

it('opens help and closes it with Escape, returning focus', async () => {
  seedSession()
  const user = userEvent.setup()
  await renderApp()
  const help = screen.getByRole('button', { name: 'Help' })
  await user.click(help)
  expect(screen.getByRole('dialog', { name: 'About EKE Ops' })).toBeTruthy()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(help)
})

it('copies a reply and lets the user reuse a question without immediately sending it', async () => {
  seedSession()
  const user = userEvent.setup()
  await renderChat()
  await user.click(screen.getByRole('button', { name: 'Summarize the available documents' }))
  await user.click(screen.getByRole('button', { name: 'Copy' }))
  expect(await navigator.clipboard.readText()).toContain('Server evidence: Atlas project is active')
  await user.click(screen.getByRole('button', { name: 'Reuse question' }))
  const editor = screen.getByLabelText('Enter your question') as HTMLTextAreaElement
  expect(editor.value).toBe('Summarize the available documents')
  expect(document.activeElement).toBe(editor)
  expect(screen.getAllByText(/Server evidence: Atlas project is active/)).toHaveLength(1)
  expect(screen.queryByRole('button', { name: /Expand chat|Restore chat size/ })).toBeNull()
  expect(screen.getByRole('button', { name: 'Download conversation' })).toBeTruthy()
})

it('keeps an unsent draft when choosing suggestions and clears it after sending', async () => {
  seedSession()
  const user = userEvent.setup()
  await renderChat()
  const editor = () => screen.getByLabelText<HTMLTextAreaElement>('Enter your question')
  await user.type(editor(), 'My draft')
  await user.click(screen.getByRole('button', { name: 'Summarize the available documents' }))
  await user.click(screen.getByRole('button', { name: 'What are the key findings?' }))
  expect(editor().value).toBe('My draft')
  await user.type(editor(), '{Shift>}{Enter}{/Shift}second line')
  expect(editor().value).toBe('My draft\nsecond line')
  await user.keyboard('{Enter}')
  expect(editor().value).toBe('')
  expect(within(screen.getByRole('log')).getByText('My draft second line')).toBeTruthy()
})

it('filters history by message content and restores the draft for an existing chat', async () => {
  seedSession()
  const user = userEvent.setup()
  await renderChat()
  await user.type(screen.getByLabelText('Enter your question'), 'Atlas{enter}')
  await user.type(screen.getByLabelText('Enter your question'), 'My draft')
  await user.click(screen.getByRole('button', { name: 'New conversation' }))
  await user.type(screen.getByLabelText('Enter your question'), 'Permissions{enter}')
  const search = screen.getByRole('searchbox', { name: 'Search conversations' })
  await user.type(search, 'Atlas project is active')
  const history = within(screen.getByRole('navigation', { name: 'Conversation history' }))
  expect(history.queryByRole('button', { name: 'Permissions' })).toBeNull()
  await user.click(history.getByRole('button', { name: 'Atlas' }))
  expect((screen.getByLabelText('Enter your question') as HTMLTextAreaElement).value).toBe('My draft')
  await user.clear(search)
  expect(history.getByRole('button', { name: 'Permissions' })).toBeTruthy()
})

it('resizes and collapses the sidebar and remembers both preferences', async () => {
  seedSession()
  const user = userEvent.setup()
  const view = await renderChat()
  const handle = screen.getByRole('separator', { name: 'Resize sidebar' })
  handle.focus()
  await user.keyboard('{ArrowRight}{ArrowRight}')
  expect(handle.getAttribute('aria-valuenow')).toBe('270')
  await user.keyboard('{Home}')
  expect(handle.getAttribute('aria-valuenow')).toBe('64')
  expect(screen.getByRole('button', { name: 'New conversation' })).toBeTruthy()
  view.unmount()
  await renderApp()
  const restored = screen.getByRole('separator', { name: 'Resize sidebar' })
  expect(restored.getAttribute('aria-valuenow')).toBe('64')
  restored.focus()
  await user.keyboard('{ArrowRight}')
  expect(restored.getAttribute('aria-valuenow')).toBe('270')
})

it('deletes only the selected conversation and clears the current view', async () => {
  seedSession()
  const user = userEvent.setup()
  const view = await renderChat()
  await user.type(screen.getByLabelText('Enter your question'), 'First question{enter}')
  await user.click(screen.getByRole('button', { name: 'New conversation' }))
  await user.type(screen.getByLabelText('Enter your question'), 'Second question{enter}')
  await user.click(screen.getByRole('button', { name: 'Delete conversation: Second question' }))
  expect(screen.getByRole('heading', { name: /Hello, Minh/ })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Second question' })).toBeNull()
  expect(screen.getByRole('button', { name: 'First question' })).toBeTruthy()
  view.unmount()
  await renderChat()
  expect(screen.queryByRole('button', { name: 'Delete conversation: Second question' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'First question' })).toBeNull()
})

it('navigates between chat and the document library without losing the conversation', async () => {
  seedSession()
  const user = userEvent.setup()
  await renderChat()
  await user.type(screen.getByLabelText('Enter your question'), 'Atlas{enter}')
  await user.click(screen.getByRole('button', { name: 'Document management' }))
  expect(screen.getByRole('heading', { name: 'Document Library' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Document management' }).getAttribute('aria-current')).toBe('page')
  await user.click(screen.getByRole('button', { name: 'Back to chat' }))
  expect(await screen.findByText(/Server evidence: Atlas project is active/)).toBeTruthy()
})

it('places navigation and account controls in the top header', async () => {
  seedSession()
  await renderApp()
  const header = screen.getByRole('banner')
  expect(within(header).getByRole('navigation', { name: 'Main navigation' })).toBeTruthy()
  expect(within(header).getByRole('button', { name: 'Account settings' })).toBeTruthy()
  expect(within(header).queryByRole('button', { name: 'Sign out' })).toBeNull()
})

it('switches dark mode and restores the preference after reload', async () => {
  const user = userEvent.setup()
  const view = await renderApp()
  await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
  expect(document.documentElement.classList.contains('dark')).toBe(true)
  expect(localStorage.getItem('eke-theme')).toBe('dark')
  view.unmount()
  await renderApp()
  expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  await user.type(screen.getByLabelText('Email address'), 'minh@example.com')
  await user.type(screen.getByLabelText('Password', { exact: true }), 'example-pass')
  if (screen.queryByLabelText('Confirm password')) await user.type(screen.getByLabelText('Confirm password'), 'example-pass')
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  await user.type(screen.getByLabelText('Display name'), 'Minh')
  await user.click(screen.getByRole('button', { name: 'Finish setup' }))
  expect(document.documentElement.classList.contains('dark')).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Switch to light mode' }))
  expect(document.documentElement.classList.contains('dark')).toBe(false)
})

it('shows the document sidebar instead of chat history when navigating to documents', async () => {
  seedSession()
  const user = userEvent.setup()
  await renderChat()
  await user.type(screen.getByLabelText('Enter your question'), 'A conversation{enter}')
  await user.click(screen.getByRole('button', { name: 'Document management' }))
  expect(screen.queryByRole('button', { name: 'New conversation' })).toBeNull()
  expect(screen.queryByRole('navigation', { name: 'Conversation history' })).toBeNull()
  expect(screen.getByText('Document library')).toBeTruthy()
  expect(within(screen.getByRole('navigation', { name: 'Document management' })).getByRole('button', { name: 'Knowledge Graph' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Chat' }))
  expect(screen.getByRole('button', { name: 'A conversation' })).toBeTruthy()
})

it('checks password confirmation in the demo form and does not store passwords', async () => {
  const user = userEvent.setup()
  await renderApp()
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  await user.type(screen.getByLabelText('Email address'), 'test@example.com')
  await user.type(screen.getByLabelText('Password', { exact: true }), 'fake-one')
  await user.type(screen.getByLabelText('Confirm password'), 'fake-two')
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  expect(screen.getByRole('alert').textContent).toBe('Passwords do not match.')
  await user.click(screen.getByRole('button', { name: 'Show password' }))
  expect((screen.getByLabelText('Password', { exact: true }) as HTMLInputElement).type).toBe('text')
  expect(JSON.stringify(localStorage)).not.toContain('fake-one')
})

it('rejects invalid credentials without entering the workspace', async () => {
  const user = userEvent.setup()
  await renderApp()
  await user.type(screen.getByLabelText('Email address'), 'unknown@example.com')
  await user.type(screen.getByLabelText('Password', { exact: true }), 'wrong-password')
  const form = screen.getByLabelText('Email address').closest('form')!
  await user.click(within(form).getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Invalid email or password.')
  expect(sessionStorage.getItem('eke-ops-access-token-v1')).toBeNull()
})

it('requests a demo password reset from the backend', async () => {
  const user = userEvent.setup()
  await renderApp()
  await user.click(screen.getByRole('button', { name: 'Forgot password?' }))
  await user.type(screen.getByLabelText('Email address'), 'demo@example.com')
  await user.click(screen.getByRole('button', { name: 'Request reset link' }))
  expect(await screen.findByRole('status')).toHaveProperty('textContent', 'If the account exists, check the local API log for the reset link.')
  expect(fetch).toHaveBeenCalledWith('/api/auth/forgot-password', expect.objectContaining({ method: 'POST', body: JSON.stringify({ email: 'demo@example.com' }) }))
  await user.click(screen.getByRole('button', { name: 'Back to sign in' }))
  expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeTruthy()
})

it('uses a reset link and removes its token from the address bar', async () => {
  window.history.replaceState(null, '', '/#reset-password=reset-token-example')
  const user = userEvent.setup()
  await renderApp()
  expect(window.location.hash).toBe('')
  await user.type(screen.getByLabelText('New password'), 'new-password')
  await user.type(screen.getByLabelText('Confirm password'), 'new-password')
  await user.click(screen.getByRole('button', { name: 'Save new password' }))
  expect(await screen.findByRole('status')).toHaveProperty('textContent', 'Your password has been updated. You can sign in now.')
  expect(fetch).toHaveBeenCalledWith('/api/auth/reset-password', expect.objectContaining({ method: 'POST', body: JSON.stringify({ token: 'reset-token-example', password: 'new-password' }) }))
})

it('opens a reset link in the current tab even when a user is signed in', async () => {
  seedSession()
  await renderApp()
  expect(screen.getByLabelText('Enter your question')).toBeTruthy()
  window.location.hash = 'reset-password=another-reset-token'
  expect(await screen.findByLabelText('New password')).toBeTruthy()
  await waitFor(() => expect(window.location.hash).toBe(''))
})

it('clears an expired session when restoring it', async () => {
  sessionStorage.setItem('eke-ops-access-token-v1', 'expired-token')
  vi.mocked(fetch).mockResolvedValueOnce({ ok: false, status: 401 } as Response)
  await renderApp()
  expect(screen.getByLabelText('Email address')).toBeTruthy()
  expect(sessionStorage.getItem('eke-ops-access-token-v1')).toBeNull()
})

it('keeps the session and reports a failed logout', async () => {
  seedSession()
  const user = userEvent.setup()
  await renderApp()
  vi.mocked(fetch).mockRejectedValueOnce(new Error('network error'))
  await user.click(screen.getByRole('button', { name: 'Account settings' }))
  await user.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Unable to sign out. Please try again.')
  expect(sessionStorage.getItem('eke-ops-access-token-v1')).toBe('test-token')
})


it('shows the server-assigned profile and role in settings', async () => {
  seedSession()
  const user = userEvent.setup()
  await renderApp()
  const settings = screen.getByRole('button', { name: 'Account settings' })
  await user.click(settings)
  const dialog = screen.getByRole('dialog', { name: 'Account settings' })
  expect(within(dialog).getByText('Minh')).toBeTruthy()
  expect(within(dialog).getByText('test@example.com')).toBeTruthy()
  expect(await within(dialog).findByText('Knowledge Manager')).toBeTruthy()
  expect(within(dialog).getByText('Finance')).toBeTruthy()
  expect(within(dialog).queryByRole('button', { name: 'Save changes' })).toBeNull()
  await user.keyboard('{Escape}')
  expect(document.activeElement).toBe(settings)
})

it('loads dashboard metrics from the document library and identity APIs', async () => {
  seedSession()
  const user = userEvent.setup()
  await renderApp()
  expect(screen.getByRole('heading', { name: 'Workspace overview' })).toBeTruthy()
  expect(await screen.findByText('7')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: /Workspaces/ }))
  expect(screen.getByText('Finance workspace')).toBeTruthy()
  expect(fetch).toHaveBeenCalledWith('/api/documents/search', expect.objectContaining({
    method: 'POST', headers: expect.any(Headers),
  }))
  await user.click(screen.getByRole('button', { name: 'Open documents' }))
  expect(screen.getByRole('heading', { name: 'Document Library' })).toBeTruthy()
})

it('keeps former demo data out of the authenticated session', async () => {
  localStorage.setItem('eke-ops-demo-role-v1', 'manager')
  localStorage.setItem('eke-ops-demo-chats-v1', JSON.stringify([{ id: 'old', title: 'Old demo chat', messages: [], updatedAt: Date.now() }]))
  seedSession()
  await renderApp()
  expect(screen.queryByText('Old demo chat')).toBeNull()
  expect(screen.queryByText('Demo mode')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Work management' })).toBeNull()
  expect(screen.getByRole('heading', { name: 'Workspace overview' })).toBeTruthy()
})

it('uses the selected answer model and authenticated server response', async () => {
  seedSession()
  const user = userEvent.setup()
  await renderChat()
  await user.selectOptions(screen.getByLabelText('Answer model'), 'slm')
  await user.type(screen.getByLabelText('Enter your question'), 'Atlas{enter}')
  expect(await screen.findByText(/Server evidence: Atlas project is active/)).toBeTruthy()
  const call = vi.mocked(fetch).mock.calls.find(([url]) => url === '/api/chat/ask')
  expect(call?.[1]?.body).toBe(JSON.stringify({ question: 'Atlas', mode: 'slm' }))
  expect(new Headers(call?.[1]?.headers).get('Authorization')).toBe('Bearer test-token')
})

it('uses the configured server default and labels OpenAI answers', async () => {
  seedSession()
  const user = userEvent.setup()
  await renderChat()
  expect(screen.getByLabelText<HTMLSelectElement>('Answer model').value).toBe('automatic')
  await user.type(screen.getByLabelText('Enter your question'), 'Atlas{enter}')
  const answer = await screen.findByRole('article', { name: 'EKE Assistant' })
  expect(within(answer).getByText('ChatGPT (OpenAI)')).toBeTruthy()
  const call = vi.mocked(fetch).mock.calls.find(([url]) => url === '/api/chat/ask')
  expect(call?.[1]?.body).toBe(JSON.stringify({ question: 'Atlas' }))
})

it('reports an unconfigured OpenAI provider and permits explicit extractive chat', async () => {
  seedSession()
  const original = vi.mocked(fetch).getMockImplementation()!
  vi.mocked(fetch).mockImplementation(async (url, options) => {
    if (url === '/api/chat/ask' && !JSON.parse(options?.body as string).mode) {
      return {
        ok: false, status: 503, json: async () => ({ detail: 'OpenAI API is not configured' }),
      } as Response
    }
    return original(url, options)
  })
  const user = userEvent.setup()
  await renderChat()
  await user.type(screen.getByLabelText('Enter your question'), 'Atlas{enter}')
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'OpenAI API is not configured')
  await user.selectOptions(screen.getByLabelText('Answer model'), 'extractive')
  await user.type(screen.getByLabelText('Enter your question'), 'Atlas{enter}')
  const answer = await screen.findByRole('article', { name: 'EKE Assistant' })
  expect(within(answer).getByText('Extractive evidence')).toBeTruthy()
})

it('blocks chat for an account without an organization membership', async () => {
  seedSession()
  vi.mocked(fetch).mockImplementation(async url => {
    if (url === '/api/auth/me') return { ok: true, json: async () => ({ id: 'account', email: 'a@example.test', display_name: 'Minh' }) } as Response
    if (url === '/api/identity/me') return { ok: false, status: 403 } as Response
    throw new Error('Unexpected request: ' + url)
  })
  await renderChat()
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringContaining('organization membership'))
  expect(screen.getByLabelText<HTMLTextAreaElement>('Enter your question').disabled).toBe(true)
  expect(within(screen.getByRole('navigation', {name: 'Main navigation'})).getByRole('button', { name: 'OCR workspace' })).toBeTruthy()
})

it('displays errors from live chat without substituting sample replies', async () => {
  seedSession()
  const original = vi.mocked(fetch).getMockImplementation()!
  vi.mocked(fetch).mockImplementation((url, options) => url === '/api/chat/ask'
    ? Promise.resolve({ ok: false, status: 503 } as Response) : original(url, options))
  const user = userEvent.setup()
  await renderChat()
  await user.type(screen.getByLabelText('Enter your question'), 'Atlas{enter}')
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Unable to complete the request. Try again.')
  expect(screen.queryByRole('article', { name: 'EKE Assistant' })).toBeNull()
})

it('opens the exact source of a server citation and returns to the live conversation', async () => {
  seedSession()
  const original = vi.mocked(fetch).getMockImplementation()!
  const citation = {
    document_id: 'legacy', chunk_id: 'source', title: 'Invoice', version: 1,
    version_id: null, quote: 'Total: 750 VND', source_locations: [], reference: 'S1',
  }
  vi.mocked(fetch).mockImplementation(async (url, options) => {
    if (url === '/api/chat/ask') return {
      ok: true, json: async () => ({ answer: 'The total is 750 VND [S1].', answer_mode: 'extractive', citations: [citation] }),
    } as Response
    if (url === '/api/documents/legacy') return {
      ok: true, json: async () => ({
        id: 'legacy', title: 'Invoice', version: 1, classification: 'internal',
        chunks: [{ id: 'source', text: citation.quote }],
      }),
    } as Response
    return original(url, options)
  })
  const user = userEvent.setup()
  await renderChat()
  await user.type(screen.getByLabelText('Enter your question'), 'total{enter}')
  await user.click(await screen.findByRole('button', { name: '[1] · Source · Invoice · v1' }))
  expect(await screen.findByText(citation.quote, { selector: 'mark' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Back to chat' }))
  expect(within(screen.getByRole('log')).getByText('total', { exact: true })).toBeTruthy()
  expect(screen.getByRole('button', { name: '[1] · Source · Invoice · v1' })).toBeTruthy()
})
