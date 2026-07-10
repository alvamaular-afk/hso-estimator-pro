import { z } from "zod";
import { eq, desc, sql } from "drizzle-orm";
import { createRouter, authedQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { projects, rabVersions } from "../../db/schema";

export const projectRouter = createRouter({
  list: authedQuery
    .input(
      z.object({
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(100).default(20),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const userId = ctx.user.id;
      const page = input?.page ?? 1;
      const limit = input?.limit ?? 20;
      const offset = (page - 1) * limit;

      const items = await db
        .select()
        .from(projects)
        .where(eq(projects.userId, userId))
        .orderBy(desc(projects.createdAt))
        .limit(limit)
        .offset(offset);

      const countResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(projects)
        .where(eq(projects.userId, userId));

      return {
        items,
        total: countResult[0]?.count ?? 0,
        page,
        limit,
      };
    }),

  get: authedQuery
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const result = await db
        .select()
        .from(projects)
        .where(eq(projects.id, input.id))
        .limit(1);

      if (!result[0]) throw new Error("Project not found");
      if (result[0].userId !== ctx.user.id) throw new Error("Unauthorized");

      // Get latest RAB version
      const rabV = await db
        .select()
        .from(rabVersions)
        .where(eq(rabVersions.projectId, input.id))
        .orderBy(desc(rabVersions.createdAt))
        .limit(1);

      return {
        ...result[0],
        latestRab: rabV[0] ?? null,
      };
    }),

  create: authedQuery
    .input(
      z.object({
        name: z.string().min(1).max(255),
        location: z.string().optional(),
        clientName: z.string().optional(),
        description: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const result = await db.insert(projects).values({
        userId: ctx.user.id,
        name: input.name,
        location: input.location,
        clientName: input.clientName,
        description: input.description,
      });

      return { id: Number(result[0].insertId), ...input };
    }),

  update: authedQuery
    .input(
      z.object({
        id: z.number(),
        name: z.string().min(1).max(255).optional(),
        location: z.string().optional(),
        clientName: z.string().optional(),
        description: z.string().optional(),
        status: z.enum(["active", "completed", "archived"]).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const { id, ...data } = input;

      const existing = await db
        .select()
        .from(projects)
        .where(eq(projects.id, id))
        .limit(1);

      if (!existing[0]) throw new Error("Project not found");
      if (existing[0].userId !== ctx.user.id) throw new Error("Unauthorized");

      await db.update(projects).set(data).where(eq(projects.id, id));
      return { id, ...data };
    }),

  delete: authedQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const existing = await db
        .select()
        .from(projects)
        .where(eq(projects.id, input.id))
        .limit(1);

      if (!existing[0]) throw new Error("Project not found");
      if (existing[0].userId !== ctx.user.id) throw new Error("Unauthorized");

      await db.delete(projects).where(eq(projects.id, input.id));
      return { success: true };
    }),

  duplicate: authedQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const existing = await db
        .select()
        .from(projects)
        .where(eq(projects.id, input.id))
        .limit(1);

      if (!existing[0]) throw new Error("Project not found");
      if (existing[0].userId !== ctx.user.id) throw new Error("Unauthorized");

      const original = existing[0];
      const result = await db.insert(projects).values({
        userId: ctx.user.id,
        name: `${original.name} (Copy)`,
        location: original.location,
        clientName: original.clientName,
        description: original.description,
        status: "active",
      });

      return { id: Number(result[0].insertId) };
    }),
});
