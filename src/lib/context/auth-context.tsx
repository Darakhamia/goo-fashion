"use client";

import { createContext, useContext } from "react";
import { useUser, useClerk } from "@clerk/nextjs";
import { coercePlan, type PlanId } from "@/lib/plans";
import { useHydrated } from "@/lib/hooks/useHydrated";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  plan: PlanId;
  joinedAt: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  // Opens Clerk's sign-in modal; Clerk's own UI collects the credentials.
  login: () => void;
  logout: () => void;
  isLoggedIn: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  login: () => {},
  logout: () => {},
  isLoggedIn: false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { user: clerkUser, isLoaded } = useUser();
  const { signOut, openSignIn } = useClerk();
  // Signed out until hydration is over, as on the server: Clerk can load
  // before React hydrates, and a first render that already knows the user
  // would not match the server HTML (#418, G2-69).
  const hydrated = useHydrated();

  const user: AuthUser | null =
    hydrated && isLoaded && clerkUser
      ? {
          id: clerkUser.id,
          name:
            clerkUser.fullName ||
            clerkUser.firstName ||
            clerkUser.emailAddresses[0]?.emailAddress.split("@")[0] ||
            "User",
          email: clerkUser.emailAddresses[0]?.emailAddress || "",
          // Plan stored in publicMetadata; defaults to "free" for unsubscribed users.
          plan: coercePlan((clerkUser.publicMetadata as { plan?: unknown }).plan),
          joinedAt: clerkUser.createdAt
            ? new Date(clerkUser.createdAt).toISOString().split("T")[0]
            : new Date().toISOString().split("T")[0],
        }
      : null;

  // Sign-in itself is handled by Clerk's UI components; this opens the Clerk
  // modal for places that need to ask a signed-out visitor to sign in.
  const login = () => {
    openSignIn();
  };

  const logout = () => {
    signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        isLoggedIn: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
