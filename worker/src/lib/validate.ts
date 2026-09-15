/** Raised by validators; route handlers translate this into a 400 response. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

export function asString(value: unknown, field: string, opts: { min?: number; max?: number; trim?: boolean } = {}): string {
  if (typeof value !== 'string') throw new ValidationError(`${field}必须是字符串`)
  const out = opts.trim === false ? value : value.trim()
  if (opts.min !== undefined && out.length < opts.min) {
    throw new ValidationError(`${field}长度不能少于 ${opts.min} 个字符`)
  }
  if (opts.max !== undefined && out.length > opts.max) {
    throw new ValidationError(`${field}长度不能超过 ${opts.max} 个字符`)
  }
  return out
}

export function optionalString(
  value: unknown,
  field: string,
  opts: { max?: number } = {}
): string | null {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string') throw new ValidationError(`${field}必须是字符串`)
  const out = value.trim()
  if (out === '') return null
  if (opts.max !== undefined && out.length > opts.max) {
    throw new ValidationError(`${field}长度不能超过 ${opts.max} 个字符`)
  }
  return out
}

/**
 * Accepts a Unix-seconds integer or an ISO-8601 date string and normalises to
 * Unix seconds, matching the project-wide timestamp convention.
 */
export function optionalTimestamp(value: unknown, field: string): number | null {
  if (value === undefined || value === null || value === '') return null

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new ValidationError(`${field}必须是有效的时间戳`)
    return Math.floor(value)
  }

  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    if (Number.isNaN(parsed)) throw new ValidationError(`${field}不是有效的日期`)
    return Math.floor(parsed / 1000)
  }

  throw new ValidationError(`${field}必须是时间戳或日期字符串`)
}

export function optionalBooleanInt(value: unknown, field: string): number | null {
  if (value === undefined || value === null || value === '') return null
  if (typeof value === 'boolean') return value ? 1 : 0
  if (value === 0 || value === 1) return value
  if (value === '0' || value === 'false') return 0
  if (value === '1' || value === 'true') return 1
  throw new ValidationError(`${field}必须是布尔值`)
}

export function asFiniteNumber(value: unknown, field: string): number {
  const num = typeof value === 'string' ? Number(value) : value
  if (typeof num !== 'number' || !Number.isFinite(num)) {
    throw new ValidationError(`${field}必须是数字`)
  }
  return num
}

export function asEnum<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new ValidationError(`${field}必须是以下之一: ${allowed.join(', ')}`)
  }
  return value as T
}

/**
 * Reads a field that may arrive under either a camelCase or snake_case name.
 *
 * `??` cannot be used for this: an explicit `null` (meaning "clear this field")
 * is nullish, so `body.assigneeId ?? body.assignee_id` collapses a deliberate
 * null into `undefined` and the clear silently becomes a validation error.
 * Key presence is what distinguishes the two.
 */
export function pickField(
  body: Record<string, unknown>,
  ...keys: string[]
): { present: boolean; value: unknown } {
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(body, key)) {
      return { present: true, value: body[key] }
    }
  }
  return { present: false, value: undefined }
}
