import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  timestamp,
  int,
  float,
  boolean,
  json,
  bigint,
} from "drizzle-orm/mysql-core";

// ── USERS (existing - from auth) ──────────────────────────────
export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  unionId: varchar("unionId", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  subscriptionTier: mysqlEnum("subscription_tier", ["free", "pro", "enterprise"])
    .default("free")
    .notNull(),
  projectLimit: int("project_limit").default(3).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  lastSignInAt: timestamp("lastSignInAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ── PROJECTS ──────────────────────────────────────────────────
export const projects = mysqlTable("projects", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: "number", unsigned: true })
    .notNull()
    .references(() => users.id),
  name: varchar("name", { length: 255 }).notNull(),
  location: varchar("location", { length: 255 }),
  clientName: varchar("client_name", { length: 255 }),
  description: text("description"),
  status: mysqlEnum("status", ["active", "completed", "archived"])
    .default("active")
    .notNull(),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export type Project = typeof projects.$inferSelect;
export type InsertProject = typeof projects.$inferInsert;

// ── RAB VERSIONS ──────────────────────────────────────────────
export const rabVersions = mysqlTable("rab_versions", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: "number", unsigned: true })
    .notNull()
    .references(() => projects.id),
  version: int("version").default(1).notNull(),
  versionName: varchar("version_name", { length: 100 }).default("v1.0"),
  totalHpp: float("total_hpp").default(0).notNull(),
  overheadPercent: float("overhead_percent").default(10).notNull(),
  overheadAmount: float("overhead_amount").default(0).notNull(),
  grandTotal: float("grand_total").default(0).notNull(),
  status: mysqlEnum("status", ["draft", "approved", "rejected"])
    .default("draft")
    .notNull(),
  signature: varchar("signature", { length: 64 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type RabVersion = typeof rabVersions.$inferSelect;
export type InsertRabVersion = typeof rabVersions.$inferInsert;

// ── RAB ITEMS ─────────────────────────────────────────────────
export const rabItems = mysqlTable("rab_items", {
  id: serial("id").primaryKey(),
  rabVersionId: bigint("rab_version_id", { mode: "number", unsigned: true })
    .notNull()
    .references(() => rabVersions.id),
  wbsCode: varchar("wbs_code", { length: 20 }).notNull(),
  uraian: varchar("uraian", { length: 255 }).notNull(),
  volume: float("volume").default(0).notNull(),
  satuan: varchar("satuan", { length: 20 }).notNull(),
  hargaMaterial: float("harga_material").default(0).notNull(),
  hargaUpah: float("harga_upah").default(0).notNull(),
  hppSatuan: float("hpp_satuan").default(0).notNull(),
  jumlahHpp: float("jumlah_hpp").default(0).notNull(),
  materialDetail: json("material_detail"),
  laborDetail: json("labor_detail"),
  verification: text("verification"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type RabItem = typeof rabItems.$inferSelect;
export type InsertRabItem = typeof rabItems.$inferInsert;

// ── QC REPORTS ────────────────────────────────────────────────
export const qcReports = mysqlTable("qc_reports", {
  id: serial("id").primaryKey(),
  rabVersionId: bigint("rab_version_id", { mode: "number", unsigned: true })
    .notNull()
    .references(() => rabVersions.id),
  status: mysqlEnum("status", ["pass", "pass_warnings", "fail"]).notNull(),
  summary: text("summary"),
  totalItems: int("total_items").default(0),
  itemsPassed: int("items_passed").default(0),
  itemsFlagged: int("items_flagged").default(0),
  details: json("details"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type QcReport = typeof qcReports.$inferSelect;

// ── SCHEDULES ─────────────────────────────────────────────────
export const schedules = mysqlTable("schedules", {
  id: serial("id").primaryKey(),
  projectId: bigint("project_id", { mode: "number", unsigned: true })
    .notNull()
    .references(() => projects.id),
  rabVersionId: bigint("rab_version_id", { mode: "number", unsigned: true })
    .references(() => rabVersions.id),
  projectName: varchar("project_name", { length: 255 }),
  cpDuration: float("cp_duration").default(0).notNull(),
  totalDuration: float("total_duration").default(0).notNull(),
  calendarDays: int("calendar_days").default(0).notNull(),
  startDate: timestamp("start_date"),
  totalBudget: float("total_budget").default(0).notNull(),
  numberOfActivities: int("number_of_activities").default(0),
  numberOfCriticalActivities: int("number_of_critical_activities").default(0),
  criticalPath: json("critical_path"),
  granularity: varchar("granularity", { length: 20 }).default("weekly"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Schedule = typeof schedules.$inferSelect;
export type InsertSchedule = typeof schedules.$inferInsert;

// ── SCHEDULE ACTIVITIES ───────────────────────────────────────
export const scheduleActivities = mysqlTable("schedule_activities", {
  id: serial("id").primaryKey(),
  scheduleId: bigint("schedule_id", { mode: "number", unsigned: true })
    .notNull()
    .references(() => schedules.id),
  activityId: varchar("activity_id", { length: 20 }).notNull(),
  wbsCode: varchar("wbs_code", { length: 20 }),
  name: varchar("name", { length: 255 }).notNull(),
  duration: float("duration").default(0).notNull(),
  es: float("es").default(0).notNull(),
  ef: float("ef").default(0).notNull(),
  ls: float("ls").default(0).notNull(),
  lf: float("lf").default(0).notNull(),
  tf: float("tf").default(0).notNull(),
  ff: float("ff").default(0).notNull(),
  isCritical: boolean("is_critical").default(false).notNull(),
  budget: float("budget").default(0).notNull(),
  volume: float("volume").default(0),
  unit: varchar("unit", { length: 20 }),
  predecessors: json("predecessors"),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
});

export type ScheduleActivity = typeof scheduleActivities.$inferSelect;

// ── KURVA S POINTS ────────────────────────────────────────────
export const kurvaSPoints = mysqlTable("kurva_s_points", {
  id: serial("id").primaryKey(),
  scheduleId: bigint("schedule_id", { mode: "number", unsigned: true })
    .notNull()
    .references(() => schedules.id),
  period: int("period").notNull(),
  periodBudget: float("period_budget").default(0).notNull(),
  cumulativeBudget: float("cumulative_budget").default(0).notNull(),
  progressPct: float("progress_pct").default(0).notNull(),
});

export type KurvaSPoint = typeof kurvaSPoints.$inferSelect;

// ── TEMPLATES ─────────────────────────────────────────────────
export const templates = mysqlTable("templates", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: "number", unsigned: true })
    .notNull()
    .references(() => users.id),
  name: varchar("name", { length: 255 }).notNull(),
  category: varchar("category", { length: 50 }).default("general"),
  description: text("description"),
  boqTemplate: json("boq_template"),
  isPublic: boolean("is_public").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Template = typeof templates.$inferSelect;
