// Binding types are provided by the globals generated via `npm run types`
// (worker-configuration.d.ts), which mirrors wrangler.toml.
export type Bindings = {
  DB: D1Database
  FILES: R2Bucket
  CORS_ORIGINS?: string
}

export type AuthUser = {
  id: string
  username: string
  nickname: string
}

export type Variables = {
  user: AuthUser
}

export type AppEnv = { Bindings: Bindings; Variables: Variables }

export type WorkspaceRole = 'admin' | 'member'
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done'
export type ResourceType = 'link' | 'file'
