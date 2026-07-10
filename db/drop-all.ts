import { getDb } from "../api/queries/connection";
import { sql } from "drizzle-orm";

async function main() {
  const db = getDb();
  await db.execute(sql`SET FOREIGN_KEY_CHECKS = 0`);
  const tables = [
    "kurva_s_points",
    "schedule_activities",
    "schedules",
    "qc_reports",
    "rab_items",
    "rab_versions",
    "templates",
    "projects",
    "users",
    "sessions",
  ];
  for (const t of tables) {
    await db.execute(sql.raw(`DROP TABLE IF EXISTS \`${t}\``));
    console.log(`Dropped ${t}`);
  }
  await db.execute(sql`SET FOREIGN_KEY_CHECKS = 1`);
  console.log("All tables dropped successfully");
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
