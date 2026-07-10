import { ErrorMessages } from "@contracts/constants";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const createRouter = t.router;
export const publicQuery = t.procedure;

// Guest mode for local testing — bypasses all auth checks
const IS_GUEST = process.env.VITE_GUEST_MODE === "true";

const GUEST_CTX_USER = {
  id: 0,
  name: "Guest",
  email: "guest@hso.local",
  avatar: "",
  role: "user",
  unionId: "guest",
  subscriptionTier: "pro",
};

const requireAuth = t.middleware(async (opts) => {
  const { ctx, next } = opts;

  // Guest mode: auto-authenticate with mock user
  if (IS_GUEST) {
    return next({ ctx: { ...ctx, user: GUEST_CTX_USER } });
  }

  if (!ctx.user) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: ErrorMessages.unauthenticated,
    });
  }

  return next({ ctx: { ...ctx, user: ctx.user } });
});

function requireRole(role: string) {
  return t.middleware(async (opts) => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== role) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: ErrorMessages.insufficientRole,
      });
    }

    return next({ ctx: { ...ctx, user: ctx.user } });
  });
}

export const authedQuery = t.procedure.use(requireAuth);
export const adminQuery = authedQuery.use(requireRole("admin"));
