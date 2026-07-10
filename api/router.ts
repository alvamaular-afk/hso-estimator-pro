import { authRouter } from "./auth-router";
import { createRouter, publicQuery } from "./middleware";
import { projectRouter } from "./routers/project";
import { rabRouter } from "./routers/rab";
import { scheduleRouter } from "./routers/schedule";
import { exportRouter } from "./routers/export";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  project: projectRouter,
  rab: rabRouter,
  schedule: scheduleRouter,
  export: exportRouter,
});

export type AppRouter = typeof appRouter;
