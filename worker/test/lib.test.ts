import { describe, it, expect } from 'vitest'
import { hashPassword, verifyPassword } from '../src/lib/crypto'
import { generateInviteCode, isValidInviteCodeFormat, INVITE_CODE_LENGTH } from '../src/lib/invite'
import {
  asEnum,
  asFiniteNumber,
  asString,
  optionalBooleanInt,
  optionalString,
  optionalTimestamp,
  pickField,
  ValidationError,
} from '../src/lib/validate'
import { extractBearerToken } from '../src/middleware/auth'

describe('password hashing', () => {
  it('produces a salt:hash pair', async () => {
    const stored = await hashPassword('password123')
    const [salt, hash] = stored.split(':')

    expect(salt).toMatch(/^[0-9a-f]{32}$/) // 16 bytes
    expect(hash).toMatch(/^[0-9a-f]{64}$/) // 32 bytes
  })

  it('never stores the plaintext password', async () => {
    const stored = await hashPassword('password123')
    expect(stored).not.toContain('password123')
  })

  it('salts per call so identical passwords hash differently', async () => {
    const a = await hashPassword('password123')
    const b = await hashPassword('password123')
    expect(a).not.toBe(b)
  })

  it('verifies the correct password', async () => {
    const stored = await hashPassword('password123')
    await expect(verifyPassword(stored, 'password123')).resolves.toBe(true)
  })

  it('rejects the wrong password', async () => {
    const stored = await hashPassword('password123')
    await expect(verifyPassword(stored, 'password124')).resolves.toBe(false)
  })

  it('rejects a malformed stored hash instead of throwing', async () => {
    await expect(verifyPassword('not-a-valid-hash', 'password123')).resolves.toBe(false)
    await expect(verifyPassword('', 'password123')).resolves.toBe(false)
    await expect(verifyPassword('deadbeef', 'password123')).resolves.toBe(false)
  })

  it('handles unicode passwords', async () => {
    const stored = await hashPassword('密码🔒测试')
    await expect(verifyPassword(stored, '密码🔒测试')).resolves.toBe(true)
    await expect(verifyPassword(stored, '密码🔒测')).resolves.toBe(false)
  })
})

describe('invite codes', () => {
  it('has the documented length', () => {
    expect(generateInviteCode()).toHaveLength(INVITE_CODE_LENGTH)
  })

  it('only uses the unambiguous alphabet', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateInviteCode()
      expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/)
      expect(code).not.toMatch(/[IO01]/)
    }
  })

  it('produces varied codes', () => {
    const codes = new Set(Array.from({ length: 200 }, () => generateInviteCode()))
    // With 32^6 ≈ 1e9 possibilities, 200 draws should be essentially unique.
    expect(codes.size).toBeGreaterThan(190)
  })

  it('validates format correctly', () => {
    expect(isValidInviteCodeFormat('ABCDEF')).toBe(true)
    expect(isValidInviteCodeFormat('ABCDE')).toBe(false)
    expect(isValidInviteCodeFormat('ABCDEFG')).toBe(false)
    expect(isValidInviteCodeFormat('IIIIII')).toBe(false) // I not in alphabet
    expect(isValidInviteCodeFormat('000000')).toBe(false) // 0 not in alphabet
    expect(isValidInviteCodeFormat('abcdef')).toBe(false) // caller must uppercase
    expect(isValidInviteCodeFormat('')).toBe(false)
  })
})

describe('validators', () => {
  it('asString trims and enforces bounds', () => {
    expect(asString('  hi  ', '字段')).toBe('hi')
    expect(() => asString('', '字段', { min: 1 })).toThrow(ValidationError)
    expect(() => asString('abc', '字段', { max: 2 })).toThrow(ValidationError)
    expect(() => asString(42, '字段')).toThrow(ValidationError)
  })

  it('optionalString normalises blanks to null', () => {
    expect(optionalString(undefined, '字段')).toBeNull()
    expect(optionalString(null, '字段')).toBeNull()
    expect(optionalString('', '字段')).toBeNull()
    expect(optionalString('   ', '字段')).toBeNull()
    expect(optionalString(' value ', '字段')).toBe('value')
    expect(() => optionalString('abcd', '字段', { max: 2 })).toThrow(ValidationError)
  })

  it('optionalTimestamp converts ISO strings to Unix seconds', () => {
    expect(optionalTimestamp(1800000000, '截止')).toBe(1800000000)
    expect(optionalTimestamp('2027-01-01T00:00:00.000Z', '截止')).toBe(1798761600)
    expect(optionalTimestamp(null, '截止')).toBeNull()
    expect(optionalTimestamp('', '截止')).toBeNull()
    expect(() => optionalTimestamp('not-a-date', '截止')).toThrow(ValidationError)
    expect(() => optionalTimestamp({}, '截止')).toThrow(ValidationError)
  })

  it('optionalBooleanInt accepts booleans, numbers and strings', () => {
    expect(optionalBooleanInt(true, '归档')).toBe(1)
    expect(optionalBooleanInt(false, '归档')).toBe(0)
    expect(optionalBooleanInt(1, '归档')).toBe(1)
    expect(optionalBooleanInt(0, '归档')).toBe(0)
    expect(optionalBooleanInt('true', '归档')).toBe(1)
    expect(optionalBooleanInt('false', '归档')).toBe(0)
    expect(optionalBooleanInt(null, '归档')).toBeNull()
    expect(() => optionalBooleanInt('maybe', '归档')).toThrow(ValidationError)
  })

  it('asFiniteNumber rejects NaN and Infinity', () => {
    expect(asFiniteNumber(1.5, '排序')).toBe(1.5)
    expect(asFiniteNumber('2.5', '排序')).toBe(2.5)
    expect(() => asFiniteNumber('abc', '排序')).toThrow(ValidationError)
    expect(() => asFiniteNumber(NaN, '排序')).toThrow(ValidationError)
    expect(() => asFiniteNumber(Infinity, '排序')).toThrow(ValidationError)
  })

  it('asEnum rejects values outside the allow-list', () => {
    expect(asEnum('todo', ['todo', 'done'] as const, '状态')).toBe('todo')
    expect(() => asEnum('bogus', ['todo', 'done'] as const, '状态')).toThrow(ValidationError)
    expect(() => asEnum(1, ['todo'] as const, '状态')).toThrow(ValidationError)
  })

  it('pickField distinguishes an explicit null from an absent key', () => {
    // This is the case that `??` gets wrong: null must stay distinguishable.
    expect(pickField({ a: null }, 'a')).toEqual({ present: true, value: null })
    expect(pickField({}, 'a')).toEqual({ present: false, value: undefined })
    expect(pickField({ a: null }, 'a', 'b')).toEqual({ present: true, value: null })
    expect(pickField({ b: 1 }, 'a', 'b')).toEqual({ present: true, value: 1 })
    expect(pickField({ a: undefined }, 'a')).toEqual({ present: true, value: undefined })
  })
})

describe('extractBearerToken', () => {
  it('extracts a well-formed token', () => {
    expect(extractBearerToken('Bearer abc123')).toBe('abc123')
  })

  it('is scheme-case-insensitive', () => {
    expect(extractBearerToken('bearer abc123')).toBe('abc123')
    expect(extractBearerToken('BEARER abc123')).toBe('abc123')
  })

  it('tolerates extra whitespace', () => {
    expect(extractBearerToken('Bearer   abc123  ')).toBe('abc123')
  })

  it('returns null for missing or malformed headers', () => {
    expect(extractBearerToken(undefined)).toBeNull()
    expect(extractBearerToken('')).toBeNull()
    expect(extractBearerToken('abc123')).toBeNull()
    expect(extractBearerToken('Basic abc123')).toBeNull()
    expect(extractBearerToken('Bearer')).toBeNull()
  })
})
