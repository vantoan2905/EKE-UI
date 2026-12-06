// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QuickNavigation } from './QuickNavigation'

const props = { page: 'chat' as const, t: (key: import('../lib/i18n').TranslationKey) => key, onNavigate: vi.fn(), onOpenSettings: vi.fn(), onOpenHelp: vi.fn() }

describe('quick navigation', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks() })
  afterEach(cleanup)

  it('keeps five defaults and persists pinned features', async () => {
    const user = userEvent.setup()
    const view = render(<QuickNavigation {...props}/>)
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(within(nav).getByRole('button', { name: 'OCR workspace' })).toBeTruthy()
    expect(nav.querySelectorAll('.quick-icons button')).toHaveLength(5)
    await user.click(within(nav).getByRole('button', { name: 'All features' }))
    const menu = screen.getByRole('dialog', { name: 'All features' })
    await user.click(within(menu).getByRole('button', { name: 'Add shortcut: Account settings' }))
    expect(nav.querySelectorAll('.quick-icons button')).toHaveLength(6)
    expect(within(menu).getByRole('button', { name: 'Remove shortcut: Account settings' }).getAttribute('aria-pressed')).toBe('true')
    view.unmount()
    render(<QuickNavigation {...props}/>)
    expect(screen.getByRole('button', { name: 'Account settings' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Account settings' }))
    expect(props.onOpenSettings).toHaveBeenCalledOnce()
  })

  it('opens a feature and closes the menu', async () => {
    const user = userEvent.setup()
    render(<QuickNavigation {...props}/>)
    await user.click(screen.getByRole('button', { name: 'All features' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'OCR workspace' }))
    expect(props.onNavigate).toHaveBeenCalledWith('ocr')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
