import { z } from "zod";
import { eq } from "drizzle-orm";
import { createRouter, authedQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { projects, rabVersions, schedules, scheduleActivities, kurvaSPoints, rabItems } from "../../db/schema";
import { TRPCError } from "@trpc/server";
import { runScheduleBuilder } from "../lib/python-runner";

// ── SCHEDULE ROUTER ───────────────────────────────────────────
export const scheduleRouter = createRouter({
  build: authedQuery
    .input(
      z.object({
        rabVersionId: z.number(),
        startDate: z.string().optional(),
        customDurations: z.record(z.string(), z.number()).optional(),
        granularity: z.enum(["daily", "weekly", "monthly"]).default("weekly"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();

      // Get RAB version with items
      const version = await db
        .select()
        .from(rabVersions)
        .where(eq(rabVersions.id, input.rabVersionId))
        .limit(1);

      if (!version[0]) throw new TRPCError({ code: "NOT_FOUND", message: "RAB version not found" });

      const project = await db
        .select()
        .from(projects)
        .where(eq(projects.id, version[0].projectId))
        .limit(1);

      if (!project[0] || project[0].userId !== ctx.user.id) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      // Get RAB items
      const items = await db
        .select()
        .from(rabItems)
        .where(eq(rabItems.rabVersionId, input.rabVersionId));

      if (items.length === 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "RAB has no items" });
      }

      // ── CALL PYTHON CPM ENGINE ──────────────────────────
      // Build RAB result format expected by cpm_engine
      const rabResult = {
        items: items.map((i) => ({
          wbs_code: i.wbsCode,
          uraian: i.uraian,
          volume: i.volume,
          satuan: i.satuan,
          jumlah: i.jumlahHpp,
        })),
      };

      const pyInput = {
        rab_result: rabResult,
        project_name: project[0].name,
        granularity: input.granularity,
        custom_durations: input.customDurations,
      };

      let pyResult: any;
      try {
        pyResult = await runScheduleBuilder(pyInput);
      } catch (err) {
        console.error("[Schedule Builder] Python error:", err);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Schedule builder failed: ${(err as Error).message}`,
        });
      }

      if (!pyResult || pyResult.status === "ERROR") {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: pyResult?.message ?? "Schedule calculation failed",
        });
      }

      // Extract results from Python
      const cpDuration = pyResult.cp_duration ?? 0;
      const totalDuration = pyResult.total_duration ?? 0;
      const calendarDays = pyResult.calendar_days ?? Math.ceil(totalDuration / 6 * 7);
      const totalBudget = pyResult.total_budget ?? 0;
      const numberOfActivities = pyResult.number_of_activities ?? 0;
      const numberOfCriticalActivities = pyResult.number_of_critical_activities ?? 0;
      const allActivities = pyResult.all_activities ?? [];
      const criticalPath = pyResult.critical_path ?? [];
      const kurvaS = pyResult.kurva_s ?? { points: [] };

      // Save schedule
      const schedResult = await db.insert(schedules).values({
        projectId: version[0].projectId,
        rabVersionId: input.rabVersionId,
        projectName: project[0].name,
        cpDuration,
        totalDuration,
        calendarDays,
        startDate: input.startDate ? new Date(input.startDate) : new Date(),
        totalBudget,
        numberOfActivities,
        numberOfCriticalActivities,
        criticalPath: criticalPath.map((n: any) => ({ id: n.id, name: n.name, duration: n.duration })),
        granularity: input.granularity,
      });

      const scheduleId = Number(schedResult[0].insertId);

      // Save activities
      for (const act of allActivities) {
        await db.insert(scheduleActivities).values({
          scheduleId,
          activityId: act.id,
          wbsCode: act.wbs,
          name: act.name,
          duration: act.duration,
          es: act.es,
          ef: act.ef,
          ls: act.ls ?? 0,
          lf: act.lf ?? 0,
          tf: act.tf ?? 0,
          ff: act.ff ?? 0,
          isCritical: act.is_critical ?? false,
          budget: act.budget ?? 0,
          volume: act.volume ?? 0,
          unit: act.unit ?? "",
          predecessors: act.predecessors ?? [],
        });
      }

      // Save Kurva S points
      const ksPoints = kurvaS.points ?? [];
      for (const p of ksPoints) {
        await db.insert(kurvaSPoints).values({
          scheduleId,
          period: p.period,
          periodBudget: p.period_budget ?? p.periodBudget ?? 0,
          cumulativeBudget: p.cumulative_budget ?? p.cumulativeBudget ?? 0,
          progressPct: p.progress_pct ?? p.progressPct ?? 0,
        });
      }

      return {
        scheduleId,
        cpDuration,
        totalDuration,
        calendarDays,
        totalBudget,
        numberOfActivities,
        numberOfCriticalActivities,
        activities: allActivities.map((n: any) => ({
          id: n.id,
          name: n.name,
          wbsCode: n.wbs,
          duration: n.duration,
          es: n.es,
          ef: n.ef,
          tf: n.tf,
          isCritical: n.is_critical,
          budget: n.budget,
        })),
        kurvaS: {
          granularity: input.granularity,
          points: ksPoints.map((p: any) => ({
            period: p.period,
            periodBudget: p.period_budget ?? p.periodBudget ?? 0,
            cumulativeBudget: p.cumulative_budget ?? p.cumulativeBudget ?? 0,
            progressPct: p.progress_pct ?? p.progressPct ?? 0,
          })),
        },
      };
    }),

  get: authedQuery
    .input(z.object({ scheduleId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();

      const sched = await db
        .select()
        .from(schedules)
        .where(eq(schedules.id, input.scheduleId))
        .limit(1);

      if (!sched[0]) throw new TRPCError({ code: "NOT_FOUND" });

      const project = await db
        .select()
        .from(projects)
        .where(eq(projects.id, sched[0].projectId))
        .limit(1);

      if (!project[0] || project[0].userId !== ctx.user.id) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      const activities = await db
        .select()
        .from(scheduleActivities)
        .where(eq(scheduleActivities.scheduleId, input.scheduleId));

      return { ...sched[0], activities };
    }),

  kurvaS: authedQuery
    .input(z.object({ scheduleId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();

      const sched = await db
        .select()
        .from(schedules)
        .where(eq(schedules.id, input.scheduleId))
        .limit(1);

      if (!sched[0]) throw new TRPCError({ code: "NOT_FOUND" });

      const project = await db
        .select()
        .from(projects)
        .where(eq(projects.id, sched[0].projectId))
        .limit(1);

      if (!project[0] || project[0].userId !== ctx.user.id) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      const points = await db
        .select()
        .from(kurvaSPoints)
        .where(eq(kurvaSPoints.scheduleId, input.scheduleId))
        .orderBy(kurvaSPoints.period);

      return {
        scheduleId: input.scheduleId,
        granularity: sched[0].granularity,
        totalBudget: sched[0].totalBudget,
        points,
      };
    }),
});
