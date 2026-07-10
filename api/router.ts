import { authRouter } from "./auth-router";
import { createRouter, publicQuery } from "./middleware";
import { projectRouter } from "./routers/project";
import { rabRouter } from "./routers/rab";
import { scheduleRouter } from "./routers/schedule";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  project: projectRouter,
  rab: rabRouter,
  schedule: scheduleRouter,
});

export type AppRouter = typeof appRouter;
