import { z } from "zod";
import { eq } from "drizzle-orm";
import { createRouter, authedQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { projects, rabVersions, rabItems } from "../../db/schema";
import { TRPCError } from "@trpc/server";
import { runPython } from "../lib/python-runner";
import { readFileSync, unlinkSync } from "fs";

export const exportRouter = createRouter({
  rabExcel: authedQuery
    .input(z.object({ versionId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();

      // Get RAB version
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

      // Get items
      const items = await db
        .select()
        .from(rabItems)
        .where(eq(rabItems.rabVersionId, input.versionId));

      // Call Python export script
      const pyInput = {
        project: {
          name: project[0].name,
          location: project[0].location ?? "",
          clientName: project[0].clientName ?? "",
        },
        items: items.map((i) => ({
          wbsCode: i.wbsCode,
          uraian: i.uraian,
          volume: i.volume,
          satuan: i.satuan,
          hargaMaterial: i.hargaMaterial,
          hargaUpah: i.hargaUpah,
          hppSatuan: i.hppSatuan,
          jumlahHpp: i.jumlahHpp,
        })),
        totalHpp: version[0].totalHpp,
        overheadPercent: version[0].overheadPercent,
        overheadAmount: version[0].overheadAmount,
        grandTotal: version[0].grandTotal,
        auditLog: [], // Could fetch from DB if stored
        outputDir: "/tmp/hso-exports",
        filename: `RAB_${project[0].name.replace(/\s+/g, "_")}_v${version[0].version}.xlsx`,
      };

      let result: any;
      try {
        result = await runPython({
          script: `${process.cwd()}/api/python/export_rab.py`,
          input: pyInput,
          timeout: 30000,
        });
      } catch (err) {
        console.error("[Export] Python error:", err);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Export failed: ${(err as Error).message}`,
        });
      }

      if (!result || (result as any).status === "ERROR") {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: (result as any)?.message ?? "Export failed",
        });
      }

      // Read file and return as base64
      const filepath = (result as any).filepath;
      const fileBuffer = readFileSync(filepath);
      const base64 = fileBuffer.toString("base64");

      // Clean up temp file
      try { unlinkSync(filepath); } catch { /* ignore */ }

      return {
        filename: (result as any).filename,
        data: base64,
        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      };
    }),
});
