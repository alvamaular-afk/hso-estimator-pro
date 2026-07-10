import { z } from "zod";
import { eq } from "drizzle-orm";
import { createRouter, authedQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { projects, rabVersions, schedules, scheduleActivities, kurvaSPoints, rabItems } from "../../db/schema";
import { TRPCError } from "@trpc/server";

// ── WBS DEFAULT DEPENDENCIES ──────────────────────────────────
const WBS_DEPS: Record<string, string[]> = {
  "WBS-01A": [],
  "WBS-01B": ["WBS-01A"],
  "WBS-02A": ["WBS-01B"],
  "WBS-02B": ["WBS-02A"],
  "WBS-02E": ["WBS-02B"],
  "WBS-02C": ["WBS-02E"],
  "WBS-02D": ["WBS-02C"],
  "WBS-03A": ["WBS-02E"],
  "WBS-03B": ["WBS-02E"],
  "WBS-03C": ["WBS-03A", "WBS-03B"],
  "WBS-04B": ["WBS-03A", "WBS-03B"],
  "WBS-04A": ["WBS-04B"],
  "WBS-04C": ["WBS-04B"],
  "WBS-04D": ["WBS-04A", "WBS-03C"],
  "WBS-05A": ["WBS-02E"],
  "WBS-05B": ["WBS-05A"],
  "WBS-05C": ["WBS-05A"],
  "WBS-06A": ["WBS-03A", "WBS-03B"],
};

const WBS_NAMES: Record<string, string> = {
  "WBS-01A": "Pekerjaan Bongkaran",
  "WBS-01B": "Pekerjaan Galian Tanah",
  "WBS-02A": "Pekerjaan Pilecap",
  "WBS-02B": "Pekerjaan Sloof/Balok",
  "WBS-02C": "Pekerjaan Plat Lantai",
  "WBS-02D": "Pekerjaan Tangga",
  "WBS-02E": "Pekerjaan Kolom",
  "WBS-03A": "Pekerjaan Dinding Hebel",
  "WBS-03B": "Pekerjaan Dinding Bata",
  "WBS-03C": "Pekerjaan Plafon Gypsum",
  "WBS-04A": "Pekerjaan Keramik/Granit",
  "WBS-04B": "Pekerjaan Screed",
  "WBS-04C": "Pekerjaan Waterproofing",
  "WBS-04D": "Pekerjaan Pengecatan",
  "WBS-05A": "Pekerjaan Baja Ringan",
  "WBS-05B": "Pekerjaan Atap Spandek",
  "WBS-05C": "Pekerjaan Kanopi",
  "WBS-06A": "Pekerjaan Instalasi Listrik",
};

const PROD_RATES: Record<string, number> = {
  "WBS-01A": 15, "WBS-01B": 8, "WBS-02A": 0.8, "WBS-02B": 1.0,
  "WBS-02C": 1.2, "WBS-02D": 0.6, "WBS-02E": 1.0, "WBS-03A": 5.4,
  "WBS-03B": 4.0, "WBS-03C": 8.0, "WBS-04A": 4.0, "WBS-04B": 12.0,
  "WBS-04C": 6.0, "WBS-04D": 15.0, "WBS-05A": 8.0, "WBS-05B": 15.0,
  "WBS-05C": 5.0, "WBS-06A": 4.0,
};

// ── CPM ENGINE (TypeScript port for backend) ──────────────────
interface CPMNode {
  id: string;
  wbsCode: string;
  name: string;
  duration: number;
  es: number;
  ef: number;
  ls: number;
  lf: number;
  tf: number;
  ff: number;
  isCritical: boolean;
  budget: number;
  predecessors: string[];
  successors: string[];
}

function calculateDuration(wbs: string, volume: number): number {
  const rate = PROD_RATES[wbs] ?? 5.0;
  const efficiency = volume > 500 ? 1.15 : volume > 100 ? 1.08 : 1.0;
  const ml = volume / (rate * efficiency);
  const opt = ml * 0.75;
  const pes = ml * 1.60;
  return Math.max((opt + 4 * ml + pes) / 6, 0.5);
}

function buildCPM(
  items: { wbsCode: string; uraian: string; volume: number; satuan: string; jumlahHpp: number }[],
  manualDurations?: Record<string, number>
): CPMNode[] {
  const nodes: CPMNode[] = [];
  const wbsToIds: Record<string, string[]> = {};

  // Create nodes
  items.forEach((item, idx) => {
    const dur = manualDurations?.[item.wbsCode] ?? calculateDuration(item.wbsCode, item.volume);
    const id = `ACT-${String(idx + 1).padStart(3, "0")}`;
    const node: CPMNode = {
      id,
      wbsCode: item.wbsCode,
      name: item.uraian || WBS_NAMES[item.wbsCode] || item.wbsCode,
      duration: dur,
      es: 0, ef: 0, ls: 0, lf: 0, tf: 0, ff: 0,
      isCritical: false,
      budget: item.jumlahHpp,
      predecessors: [],
      successors: [],
    };
    nodes.push(node);
    wbsToIds[item.wbsCode] = wbsToIds[item.wbsCode] || [];
    wbsToIds[item.wbsCode].push(id);
  });

  // Set dependencies
  nodes.forEach((node) => {
    const preds = WBS_DEPS[node.wbsCode] || [];
    preds.forEach((pwbs) => {
      const pids = wbsToIds[pwbs] || [];
      pids.forEach((pid) => {
        if (!node.predecessors.includes(pid)) node.predecessors.push(pid);
        const pnode = nodes.find((n) => n.id === pid);
        if (pnode && !pnode.successors.includes(node.id)) pnode.successors.push(node.id);
      });
    });
  });

  // Forward pass
  const sorted = topologicalSort(nodes);
  sorted.forEach((nid) => {
    const n = nodes.find((x) => x.id === nid)!;
    if (n.predecessors.length === 0) n.es = 0;
    else n.es = Math.max(...n.predecessors.map((p) => nodes.find((x) => x.id === p)!.ef));
    n.ef = n.es + n.duration;
  });

  // Backward pass
  const maxEF = Math.max(...nodes.map((n) => n.ef));
  [...sorted].reverse().forEach((nid) => {
    const n = nodes.find((x) => x.id === nid)!;
    if (n.successors.length === 0) n.lf = maxEF;
    else n.lf = Math.min(...n.successors.map((s) => nodes.find((x) => x.id === s)!.ls));
    n.ls = n.lf - n.duration;
    n.tf = n.ls - n.es;
    n.isCritical = Math.abs(n.tf) < 0.001;
  });

  sorted.forEach((nid) => {
    const n = nodes.find((x) => x.id === nid)!;
    if (n.successors.length > 0) {
      n.ff = Math.min(...n.successors.map((s) => nodes.find((x) => x.id === s)!.es)) - n.ef;
    } else {
      n.ff = maxEF - n.ef;
    }
  });

  return nodes;
}

function topologicalSort(nodes: CPMNode[]): string[] {
  const inDeg: Record<string, number> = {};
  nodes.forEach((n) => (inDeg[n.id] = 0));
  nodes.forEach((n) => n.successors.forEach((s) => inDeg[s]++));
  const q = nodes.filter((n) => inDeg[n.id] === 0).map((n) => n.id);
  const result: string[] = [];
  while (q.length) {
    const cur = q.shift()!;
    result.push(cur);
    const node = nodes.find((n) => n.id === cur)!;
    node.successors.forEach((s) => {
      inDeg[s]--;
      if (inDeg[s] === 0) q.push(s);
    });
  }
  return result;
}

function generateKurvaS(nodes: CPMNode[], granularity: string = "weekly") {
  const timeUnit = granularity === "daily" ? 1 : granularity === "monthly" ? 26 : 6;
  const totalDur = Math.max(...nodes.map((n) => n.ef));
  const nPeriods = Math.ceil(totalDur / timeUnit) || 1;
  const budgets = new Array(nPeriods + 1).fill(0);

  nodes.forEach((n) => {
    const sp = Math.floor(n.es / timeUnit);
    const ep = Math.floor(n.ef / timeUnit);
    const active = Math.max(ep - sp + 1, 1);
    const perP = n.budget / active;
    for (let p = sp; p <= Math.min(ep, nPeriods); p++) {
      if (p <= nPeriods) budgets[p] += perP;
    }
  });

  const points = [];
  let cum = 0;
  const total = budgets.reduce((a, b) => a + b, 0);
  for (let p = 0; p <= nPeriods; p++) {
    cum += budgets[p];
    points.push({ period: p, periodBudget: Math.round(budgets[p] * 100) / 100, cumulativeBudget: Math.round(cum * 100) / 100, progressPct: total > 0 ? Math.round((cum / total) * 10000) / 100 : 0 });
  }

  return {
    granularity,
    timeUnitDays: timeUnit,
    points,
    totalBudget: Math.round(total * 100) / 100,
    totalDurationWorkDays: Math.round(totalDur * 10) / 10,
    totalDurationCalendarDays: Math.ceil(totalDur / 6 * 7),
    criticalPathDuration: Math.round(totalDur * 10) / 10,
    criticalPath: nodes.filter((n) => n.isCritical).map((n) => n.id),
  };
}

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

      // Build CPM
      const cpmItems = items.map((i) => ({
        wbsCode: i.wbsCode,
        uraian: i.uraian,
        volume: i.volume,
        satuan: i.satuan,
        jumlahHpp: i.jumlahHpp,
      }));

      const nodes = buildCPM(cpmItems, input.customDurations);
      const cpNodes = nodes.filter((n) => n.isCritical);
      const totalDur = Math.max(...nodes.map((n) => n.ef));

      // Save schedule
      const schedResult = await db.insert(schedules).values({
        projectId: version[0].projectId,
        rabVersionId: input.rabVersionId,
        projectName: project[0].name,
        cpDuration: totalDur,
        totalDuration: totalDur,
        calendarDays: Math.ceil(totalDur / 6 * 7),
        startDate: input.startDate ? new Date(input.startDate) : new Date(),
        totalBudget: version[0].totalHpp,
        numberOfActivities: nodes.length,
        numberOfCriticalActivities: cpNodes.length,
        criticalPath: cpNodes.map((n) => ({ id: n.id, name: n.name, duration: n.duration })),
        granularity: input.granularity,
      });

      const scheduleId = Number(schedResult[0].insertId);

      // Save activities
      for (const n of nodes) {
        await db.insert(scheduleActivities).values({
          scheduleId,
          activityId: n.id,
          wbsCode: n.wbsCode,
          name: n.name,
          duration: n.duration,
          es: n.es,
          ef: n.ef,
          ls: n.ls,
          lf: n.lf,
          tf: n.tf,
          ff: n.ff,
          isCritical: n.isCritical,
          budget: n.budget,
          predecessors: n.predecessors,
        });
      }

      // Generate and save Kurva S
      const ks = generateKurvaS(nodes, input.granularity);
      for (const p of ks.points) {
        await db.insert(kurvaSPoints).values({
          scheduleId,
          period: p.period,
          periodBudget: p.periodBudget,
          cumulativeBudget: p.cumulativeBudget,
          progressPct: p.progressPct,
        });
      }

      return {
        scheduleId,
        cpDuration: totalDur,
        totalDuration: totalDur,
        calendarDays: Math.ceil(totalDur / 6 * 7),
        totalBudget: version[0].totalHpp,
        numberOfActivities: nodes.length,
        numberOfCriticalActivities: cpNodes.length,
        activities: nodes.map((n) => ({
          id: n.id,
          name: n.name,
          wbsCode: n.wbsCode,
          duration: n.duration,
          es: n.es,
          ef: n.ef,
          tf: n.tf,
          isCritical: n.isCritical,
          budget: n.budget,
        })),
        kurvaS: ks,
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
