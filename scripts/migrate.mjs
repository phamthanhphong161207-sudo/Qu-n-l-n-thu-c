// Chạy: pnpm db:migrate  (cần biến môi trường DATABASE_URL)
import { existsSync, readFileSync } from 'node:fs'
import pg from 'pg'

// Tự đọc .env.local / .env nếu có (không ghi đè biến đã đặt sẵn)
for (const file of ['.env.local', '.env']) {
  if (!existsSync(file)) continue
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
    if (!m || process.env[m[1]] !== undefined) continue
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}

const url = process.env.DATABASE_URL
if (!url) {
  console.error('Thiếu DATABASE_URL. Hãy đặt trong .env.local hoặc biến môi trường.')
  process.exit(1)
}

const sql = readFileSync(new URL('./migrate.sql', import.meta.url), 'utf8')
const client = new pg.Client({ connectionString: url })

try {
  await client.connect()
  await client.query('BEGIN')
  await client.query(sql)
  await client.query('COMMIT')
  console.log('Cập nhật database thành công.')
} catch (err) {
  await client.query('ROLLBACK').catch(() => {})
  console.error('Lỗi khi cập nhật database:', err.message)
  process.exitCode = 1
} finally {
  await client.end()
}
