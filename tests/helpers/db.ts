import { execFileSync } from "node:child_process"

const PSQL = process.env.PSQL_PATH ?? "C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe"
const PGPASSWORD = process.env.PGPASSWORD ?? "asef"

/** Read-only database verification through the local psql client. */
export function query(sql: string): string[] {
  const output = execFileSync(
    PSQL,
    ["-h", "127.0.0.1", "-p", "5432", "-U", "postgres", "-d", "supportinbox", "-t", "-A", "-F", "|", "-c", sql],
    { encoding: "utf8", env: { ...process.env, PGPASSWORD } }
  )
  return output
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
}

export function conversationCount(reference: string): number {
  return Number(query(`SELECT count(*) FROM "Conversation" WHERE reference = '${reference}'`)[0] ?? 0)
}

export function messageCount(conversationId: string): number {
  return Number(query(`SELECT count(*) FROM "Message" WHERE "conversationId" = '${conversationId}'`)[0] ?? 0)
}

export function tenantCount(slug: string): number {
  return Number(query(`SELECT count(*) FROM "Tenant" WHERE slug = '${slug}'`)[0] ?? 0)
}

export function recordCount(table: string, where: string): number {
  return Number(query(`SELECT count(*) FROM "${table}" WHERE ${where}`)[0] ?? 0)
}
