import type { Context } from 'hono'
import { ValidationError } from './validate'

type JsonContext = Context<any, any, any>

export function badRequest(c: JsonContext, message: string) {
  return c.json({ error: message }, 400)
}

export function notFound(c: JsonContext, message = '资源不存在') {
  return c.json({ error: message }, 404)
}

export function forbidden(c: JsonContext, message = '无权访问该资源') {
  return c.json({ error: message }, 403)
}

export function conflict(c: JsonContext, message: string) {
  return c.json({ error: message }, 409)
}

/**
 * Reads a required path parameter. Hono types `req.param()` as
 * `string | undefined`, so this narrows it once for every route that needs it.
 */
export function requireParam(c: JsonContext, name: string): string {
  const value = c.req.param(name)
  if (!value) throw new ValidationError(`缺少路径参数: ${name}`)
  return value
}

/**
 * Wraps a route handler so `ValidationError`s become 400 responses instead of
 * 500s. Unexpected errors are re-thrown so they surface in the Workers log.
 */
export function withValidation<T extends JsonContext>(
  handler: (c: T) => Promise<Response> | Response
) {
  return async (c: T): Promise<Response> => {
    try {
      return await handler(c)
    } catch (error) {
      if (error instanceof ValidationError) {
        return badRequest(c, error.message)
      }
      throw error
    }
  }
}
