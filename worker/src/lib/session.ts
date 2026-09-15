import { eq, and, gt } from 'drizzle-orm'
import type { DrizzleD1Database } from 'drizzle-orm/d1'
import { sessions, users, type User } from '../db/schema'

const SESSION_DURATION_DAYS = 7

export async function createSession(
  db: DrizzleD1Database<any>,
  userId: string
): Promise<string> {
  const tokenId = crypto.randomUUID()
  const now = Math.floor(Date.now() / 1000)
  const expiresAt = now + SESSION_DURATION_DAYS * 24 * 60 * 60

  await db.insert(sessions).values({
    id: tokenId,
    userId,
    isActive: 1,
    expiresAt,
  })

  return tokenId
}

export async function validateSession(
  db: DrizzleD1Database<any>,
  tokenId: string
): Promise<User | null> {
  const now = Math.floor(Date.now() / 1000)

  const result = await db
    .select({
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.id, tokenId),
        eq(sessions.isActive, 1),
        gt(sessions.expiresAt, now)
      )
    )
    .get()

  return result?.user ?? null
}

export async function deleteSession(
  db: DrizzleD1Database<any>,
  tokenId: string
): Promise<void> {
  await db
    .update(sessions)
    .set({ isActive: 0 })
    .where(eq(sessions.id, tokenId))
}
