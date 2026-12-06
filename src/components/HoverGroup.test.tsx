// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { HoverGroup } from './HoverGroup'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('moves one highlight between controls and supports keyboard focus', () => {
  const { container } = render(<HoverGroup aria-label="Controls"><button>First</button><button>Second</button></HoverGroup>)
  const group = screen.getByLabelText('Controls')
  const first = screen.getByRole('button', { name: 'First' })
  const second = screen.getByRole('button', { name: 'Second' })
  vi.spyOn(group, 'getBoundingClientRect').mockReturnValue({ left: 10, top: 20 } as DOMRect)
  vi.spyOn(first, 'getBoundingClientRect').mockReturnValue({ left: 20, top: 25, width: 40, height: 30 } as DOMRect)
  vi.spyOn(second, 'getBoundingClientRect').mockReturnValue({ left: 80, top: 25, width: 50, height: 30 } as DOMRect)
  const indicator = container.querySelector('.hover-group-indicator') as HTMLElement
  fireEvent.pointerOver(first, { pointerType: 'mouse' })
  expect(indicator.style.transform).toBe('translate(10px, 5px)')
  expect(indicator.style.opacity).toBe('1')
  fireEvent.focus(second)
  expect(indicator.style.transform).toBe('translate(70px, 5px)')
  expect(indicator.style.width).toBe('50px')
  fireEvent.blur(second)
  expect(indicator.style.opacity).toBe('0')
})
