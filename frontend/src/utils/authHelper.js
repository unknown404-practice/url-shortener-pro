import { redirect } from "@tanstack/react-router";
import { getCurrentUser } from "../api/user.api";
import { login, logout } from "../store/slice/authSlice";
import { store } from "../store/store";

export async function syncAuth({ context }) {
  const { queryClient } = context;
  try {
    const user = await queryClient.ensureQueryData({
      queryKey: ["currentUser"],
      queryFn: getCurrentUser,
      retry: false,
      staleTime: 60_000,
    });
    if (user) {
      store.dispatch(login(user));
      return user;
    }
  } catch {
    store.dispatch(logout());
  }
  return null;
}

export async function checkAuth({ context }) {
  const user = await syncAuth({ context });
  if (!user) {
    throw redirect({ to: "/auth" });
  }
  return user;
}

export async function redirectIfAuthenticated({ context }) {
  const user = await syncAuth({ context });
  if (user) {
    throw redirect({ to: "/" });
  }
  return null;
}
