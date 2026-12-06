// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { readWork, WORK_KEY } from './work'

it('loads valid work items and ignores invalid local data', () => {
  localStorage.setItem(WORK_KEY, JSON.stringify([{ id: '1', title: 'Review', status: 'todo' }, { id: '2', title: 'Invalid', status: 'unknown' }]))
  expect(readWork()).toEqual([{ id: '1', title: 'Review', status: 'todo' }])
  localStorage.setItem(WORK_KEY, '{')
  expect(readWork()).toEqual([])
})
