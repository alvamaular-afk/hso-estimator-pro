import { getDb } from "../api/queries/connection";
import { sql } from "drizzle-orm";

async function main() {
  const db = getDb();
  await db.execute(sql`SET FOREIGN_KEY_CHECKS = 0`);
  await db.execute(sql`DROP TABLE IF EXISTS users`);
  await db.execute(sql`DROP TABLE IF EXISTS sessions`);
  await db.execute(sql`SET FOREIGN_KEY_CHECKS = 1`);
  console.log("Users and sessions dropped");
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
