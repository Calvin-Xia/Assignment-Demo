import { eq } from 'drizzle-orm'
import type { DrizzleD1Database } from 'drizzle-orm/d1'
import { workspaces } from '../db/schema'

// Ambiguous glyphs (0/O, 1/I/L) are excluded so codes can be read aloud.
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const INVITE_CODE_LENGTH = 6

export function generateInviteCode(): string {
  const bytes = new Uint8Array(INVITE_CODE_LENGTH)
  crypto.getRandomValues(bytes)

  let code = ''
  for (let i = 0; i < INVITE_CODE_LENGTH; i++) {
    // The alphabet is exactly 32 characters and 256 % 32 === 0, so plain modulo
    // over a uniform byte stays unbiased.
    code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length]
  }
  return code
}

export function isValidInviteCodeFormat(code: string): boolean {
  if (code.length !== INVITE_CODE_LENGTH) return false
  return [...code].every((ch) => INVITE_ALPHABET.includes(ch))
}

/** Generates an invite code that is not already present in `workspaces`. */
export async function generateUniqueInviteCode(
  db: DrizzleD1Database<any>,
  maxAttempts = 10
): Promise<string> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const code = generateInviteCode()
    const existing = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.inviteCode, code))
      .get()

    if (!existing) return code
  }

  throw new Error('无法生成唯一的邀请码，请重试')
}
