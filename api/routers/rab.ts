import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { createRouter, authedQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { projects, rabVersions, rabItems, qcReports } from "../../db/schema";
import { TRPCError } from "@trpc/server";

// ── BOQ Item Schema ───────────────────────────────────────────
const boqItemSchema = z.object({
  wbsCode: z.string().min(1),
  uraian: z.string().min(1),
  volume: z.number().positive(),
  satuan: z.string().min(1),
  spec: z.record(z.string(), z.any()).optional(),
});

// ── MOCK RAB CALCULATOR (will integrate with Python skills) ────
// This is a simplified calculator that produces realistic HPP values.
// Full integration with rab-calculator + pricelist + ahsp-labor skills
// will replace this with subprocess calls to Python.

const WBS_BASE_RATES: Record<string, { material: number; upah: number }> = {
  "WBS-01A": { material: 45000, upah: 15000 },
  "WBS-01B": { material: 35000, upah: 18000 },
  "WBS-02A": { material: 850000, upah: 320000 },
  "WBS-02B": { material: 875000, upah: 280000 },
  "WBS-02C": { material: 850000, upah: 350000 },
  "WBS-02D": { material: 850000, upah: 380000 },
  "WBS-02E": { material: 850000, upah: 310000 },
  "WBS-03A": { material: 65000, upah: 22000 },
  "WBS-03B": { material: 48000, upah: 25000 },
  "WBS-03C": { material: 72000, upah: 18000 },
  "WBS-04A": { material: 180000, upah: 45000 },
  "WBS-04B": { material: 25000, upah: 18000 },
  "WBS-04C": { material: 120000, upah: 35000 },
  "WBS-04D": { material: 28000, upah: 15000 },
  "WBS-05A": { material: 85000, upah: 28000 },
  "WBS-05B": { material: 65000, upah: 22000 },
  "WBS-05C": { material: 380000, upah: 120000 },
  "WBS-06A": { material: 85000, upah: 35000 },
};

function calculateMockRAB(boqItems: z.infer<typeof boqItemSchema>[]) {
  const items = boqItems.map((item) => {
    const rate = WBS_BASE_RATES[item.wbsCode] ?? { material: 50000, upah: 20000 };
    const hargaMaterial = rate.material;
    const hargaUpah = rate.upah;
    const hppSatuan = hargaMaterial + hargaUpah;
    const jumlahHpp = hppSatuan * item.volume;

    return {
      ...item,
      hargaMaterial,
      hargaUpah,
      hppSatuan,
      jumlahHpp,
      materialDetail: { baseRate: rate.material },
      laborDetail: { baseRate: rate.upah },
      verification: `[MOCK_CALC] ${item.wbsCode}: Material=Rp ${hargaMaterial.toLocaleString()}, Upah=Rp ${hargaUpah.toLocaleString()}`,
    };
  });

  const totalHpp = items.reduce((sum, i) => sum + i.jumlahHpp, 0);
  const overheadPercent = 10;
  const overheadAmount = totalHpp * (overheadPercent / 100);
  const grandTotal = totalHpp + overheadAmount;

  return {
    items,
    totalHpp,
    overheadPercent,
    overheadAmount,
    grandTotal,
  };
}

// ── QC MOCK ───────────────────────────────────────────────────
function generateMockQC(rabItems: any[]) {
  const totalItems = rabItems.length;
  const flagged = rabItems.filter((item) => {
    const rate = WBS_BASE_RATES[item.wbsCode];
    if (!rate) return true;
    return false;
  });

  const status = flagged.length === 0 ? "pass" : flagged.length < 3 ? "pass_warnings" : "fail";

  return {
    status,
    totalItems,
    itemsPassed: totalItems - flagged.length,
    itemsFlagged: flagged.length,
    summary: `QC Result: ${status.toUpperCase()} | ${totalItems - flagged.length}/${totalItems} items passed`,
    details: rabItems.map((item) => ({
      item: item.uraian,
      wbs: item.wbsCode,
      unitValidation: "PASS",
      priceValidation: WBS_BASE_RATES[item.wbsCode] ? "PASS" : "FLAG - No baseline",
      formulaValidation: "PASS",
      status: WBS_BASE_RATES[item.wbsCode] ? "PASS" : "FLAG",
    })),
  };
}

// ── RAB ROUTER ────────────────────────────────────────────────
export const rabRouter = createRouter({
  calculate: authedQuery
    .input(
      z.object({
        projectId: z.number(),
        boq: z.array(boqItemSchema).min(1),
        overheadPercent: z.number().min(0).max(50).default(10),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();

      // Verify project ownership
      const project = await db
        .select()
        .from(projects)
        .where(eq(projects.id, input.projectId))
        .limit(1);

      if (!project[0] || project[0].userId !== ctx.user.id) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Project not found" });
      }

      // Calculate RAB
      const result = calculateMockRAB(input.boq);

      // Get next version number
      const existingVersions = await db
        .select()
        .from(rabVersions)
        .where(eq(rabVersions.projectId, input.projectId))
        .orderBy(desc(rabVersions.version));

      const nextVersion = (existingVersions[0]?.version ?? 0) + 1;

      // Save RAB version
      const rabResult = await db.insert(rabVersions).values({
        projectId: input.projectId,
        version: nextVersion,
        versionName: `v${nextVersion}.0`,
        totalHpp: result.totalHpp,
        overheadPercent: result.overheadPercent,
        overheadAmount: result.overheadAmount,
        grandTotal: result.grandTotal,
        status: "draft",
      });

      const rabVersionId = Number(rabResult[0].insertId);

      // Save RAB items
      for (const item of result.items) {
        await db.insert(rabItems).values({
          rabVersionId,
          wbsCode: item.wbsCode,
          uraian: item.uraian,
          volume: item.volume,
          satuan: item.satuan,
          hargaMaterial: item.hargaMaterial,
          hargaUpah: item.hargaUpah,
          hppSatuan: item.hppSatuan,
          jumlahHpp: item.jumlahHpp,
          materialDetail: item.materialDetail,
          laborDetail: item.laborDetail,
          verification: item.verification,
        });
      }

      return {
        rabVersionId,
        version: nextVersion,
        ...result,
      };
    }),

  get: authedQuery
    .input(z.object({ versionId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();

      const version = await db
        .select()
        .from(rabVersions)
        .where(eq(rabVersions.id, input.versionId))
        .limit(1);

      if (!version[0]) throw new TRPCError({ code: "NOT_FOUND" });

      // Check ownership via project
      const project = await db
        .select()
        .from(projects)
        .where(eq(projects.id, version[0].projectId))
        .limit(1);

      if (!project[0] || project[0].userId !== ctx.user.id) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      const items = await db
        .select()
        .from(rabItems)
        .where(eq(rabItems.rabVersionId, input.versionId));

      return {
        ...version[0],
        items,
      };
    }),

  listVersions: authedQuery
    .input(z.object({ projectId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();

      const project = await db
        .select()
        .from(projects)
        .where(eq(projects.id, input.projectId))
        .limit(1);

      if (!project[0] || project[0].userId !== ctx.user.id) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      return db
        .select()
        .from(rabVersions)
        .where(eq(rabVersions.projectId, input.projectId))
        .orderBy(desc(rabVersions.createdAt));
    }),

  qc: authedQuery
    .input(z.object({ versionId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();

      const version = await db
        .select()
        .from(rabVersions)
        .where(eq(rabVersions.id, input.versionId))
        .limit(1);

      if (!version[0]) throw new TRPCError({ code: "NOT_FOUND" });

      const project = await db
        .select()
        .from(projects)
        .where(eq(projects.id, version[0].projectId))
        .limit(1);

      if (!project[0] || project[0].userId !== ctx.user.id) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      const items = await db
        .select()
        .from(rabItems)
        .where(eq(rabItems.rabVersionId, input.versionId));

      const qcResult = generateMockQC(items);

      // Save QC report
      await db.insert(qcReports).values({
        rabVersionId: input.versionId,
        status: qcResult.status as "pass" | "pass_warnings" | "fail",
        summary: qcResult.summary,
        totalItems: qcResult.totalItems,
        itemsPassed: qcResult.itemsPassed,
        itemsFlagged: qcResult.itemsFlagged,
        details: qcResult.details,
      });

      return qcResult;
    }),
});
