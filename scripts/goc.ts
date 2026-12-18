// prisma/migrations altındaki SQL dosyalarını sırayla uygular.
// Prisma'nın kendi _prisma_migrations tablosunu kullanır; "prisma migrate deploy" ile uyumludur,
// ama ek bir motor indirmediği için internet erişimi kısıtlı sunucuda da çalışır.
import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const klasor = join(import.meta.dirname, "..", "prisma", "migrations");
const istemci = new pg.Client({ connectionString: process.env.DATABASE_URL });
await istemci.connect();
try {
  await istemci.query("SELECT pg_advisory_lock(72707369)");
  await istemci.query(`CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    id VARCHAR(36) PRIMARY KEY NOT NULL, checksum VARCHAR(64) NOT NULL, finished_at TIMESTAMPTZ,
    migration_name VARCHAR(255) NOT NULL, logs TEXT, rolled_back_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(), applied_steps_count INTEGER NOT NULL DEFAULT 0)`);
  const { rows } = await istemci.query(
    `SELECT migration_name, checksum FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`,
  );
  const uygulanan = new Map(rows.map((r) => [r.migration_name, r.checksum]));

  const adlar = readdirSync(klasor, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  for (const ad of adlar) {
    const sql = readFileSync(join(klasor, ad, "migration.sql"), "utf8");
    const ozet = createHash("sha256").update(sql).digest("hex");
    if (uygulanan.has(ad)) {
      if (uygulanan.get(ad) !== ozet) throw new Error(`${ad} uygulandıktan sonra değiştirilmiş. Yeni bir göç dosyası ekle.`);
      continue;
    }
    await istemci.query("BEGIN");
    try {
      await istemci.query(sql);
      await istemci.query(
        `INSERT INTO "_prisma_migrations" (id, checksum, migration_name, finished_at, applied_steps_count) VALUES ($1,$2,$3,now(),1)`,
        [randomUUID(), ozet, ad],
      );
      await istemci.query("COMMIT");
      console.log(`Uygulandı: ${ad}`);
    } catch (e) {
      await istemci.query("ROLLBACK");
      throw e;
    }
  }
  console.log("Veritabanı güncel.");
} finally {
  await istemci.end();
}
