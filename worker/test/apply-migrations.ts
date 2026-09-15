import { applyD1Migrations, env } from 'cloudflare:test'

// Each test file runs in its own isolate with isolated storage, so applying the
// generated migrations once per file gives every suite a clean, migrated schema.
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS)
