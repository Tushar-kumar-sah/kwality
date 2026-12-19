import fs from "fs";
import path from "path";
import { pool } from "../db/pool";

async function runMigration(): Promise<void> {
  const sqlPath = path.resolve(__dirname, "../../migrations/001_init.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  console.log(`[Migrate] Applying ${sqlPath}...`);
  await pool.query(sql);
  console.log("[Migrate] Schema applied successfully.");
  await pool.end();
}

runMigration().catch((err) => {
  console.error("[Migrate] Failed:", err);
  process.exit(1);
});
