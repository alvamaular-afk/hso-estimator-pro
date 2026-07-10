import { useCallback } from "react";
import { trpc } from "@/providers/trpc";
import { useNavigate } from "react-router";

export type User = {
  name: string;
  avatar: string;
  email?: string;
  token: string;
  role: string;
  id: number;
  unionId?: string;
  subscriptionTier: string;
  permissions: string[];
};

export const GUEST_USER: User = {
  name: "Guest",
  avatar: "",
  email: "guest@hso.local",
  token: "guest-token",
  role: "user",
  id: 0,
  unionId: "guest",
  subscriptionTier: "pro",
  permissions: ["read", "write"],
};

const IS_GUEST = import.meta.env.VITE_GUEST_MODE === "true";

export function useAuth() {
  const utils = trpc.useUtils();
  const navigate = useNavigate();

  const {
    data: user,
    isLoading,
  } = trpc.auth.me.useQuery(undefined, {
    enabled: !IS_GUEST,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: () => {
      utils.invalidate();
      navigate("/login");
    },
  });

  const logout = useCallback(() => {
    logoutMutation.mutate();
  }, [logoutMutation]);

  // Guest mode: bypass auth, return mock user
  if (IS_GUEST) {
    return {
      user: GUEST_USER,
      isLoading: false,
      isLogin: true,
      logout: () => {
        // In guest mode, logout just reloads the page
        window.location.reload();
      },
    };
  }

  return {
    user: (user ?? undefined) as User | undefined,
    isLoading,
    isLogin: !!user,
    logout,
  };
}
