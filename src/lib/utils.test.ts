import { describe, it, expect } from 'vitest'
import {
  calculateProgress,
  cn,
  formatDate,
  formatDateTime,
  generateAvatarColor,
  getInitials,
} from './utils'

describe('cn', () => {
  it('merges class names and resolves tailwind conflicts', () => {
    expect(cn('px-2', 'px-4')).toBe('px-4')
    expect(cn('text-sm', false && 'hidden', undefined, 'font-bold')).toBe('text-sm font-bold')
  })
})

describe('formatDate', () => {
  it('treats numbers as Unix seconds', () => {
    // 1700000000 (秒) = 2023-11-14 UTC
    const formatted = formatDate(1700000000)
    expect(formatted).toMatch(/2023/)
    expect(formatted).not.toMatch(/1970/)
  })

  it('accepts a Date instance directly', () => {
    expect(formatDate(new Date(2024, 0, 15))).toMatch(/2024/)
  })

  it('renders a placeholder for nullish values', () => {
    expect(formatDate(null)).toBe('-')
    expect(formatDate(undefined)).toBe('-')
    expect(formatDate(0)).toBe('-')
  })
})

describe('formatDateTime', () => {
  it('includes the date for a Unix-seconds timestamp', () => {
    expect(formatDateTime(1700000000)).toMatch(/2023/)
  })

  it('renders a placeholder for nullish values', () => {
    expect(formatDateTime(null)).toBe('-')
    expect(formatDateTime(0)).toBe('-')
  })
})

describe('generateAvatarColor', () => {
  it('is deterministic for the same name', () => {
    expect(generateAvatarColor('张三')).toBe(generateAvatarColor('张三'))
  })

  it('returns a tailwind background class', () => {
    expect(generateAvatarColor('someone')).toMatch(/^bg-[a-z]+-500$/)
  })

  it('handles an empty string without throwing', () => {
    expect(generateAvatarColor('')).toMatch(/^bg-[a-z]+-500$/)
  })

  it('spreads different names across multiple colors', () => {
    const colors = new Set(
      ['张三', '李四', '王五', '赵六', 'alice', 'bob', 'carol'].map(generateAvatarColor),
    )
    expect(colors.size).toBeGreaterThan(1)
  })
})

describe('getInitials', () => {
  it('returns the first two characters uppercased', () => {
    expect(getInitials('alice')).toBe('AL')
    expect(getInitials('张三')).toBe('张三')
  })

  it('handles short names', () => {
    expect(getInitials('a')).toBe('A')
    expect(getInitials('')).toBe('')
  })
})

describe('calculateProgress', () => {
  it('returns 0 for an empty list', () => {
    expect(calculateProgress([])).toBe(0)
  })

  it('computes the done percentage', () => {
    expect(calculateProgress([{ status: 'done' }, { status: 'todo' }])).toBe(50)
    expect(
      calculateProgress([{ status: 'done' }, { status: 'done' }, { status: 'todo' }]),
    ).toBe(67)
  })

  it('returns 100 when everything is done', () => {
    expect(calculateProgress([{ status: 'done' }, { status: 'done' }])).toBe(100)
  })

  it('returns 0 when nothing is done', () => {
    expect(calculateProgress([{ status: 'todo' }, { status: 'review' }])).toBe(0)
  })
})
