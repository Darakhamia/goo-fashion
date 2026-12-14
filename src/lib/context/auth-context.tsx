"use client";

import { createContext, useContext, useEffect } from "react";
import { useClerk } from "@clerk/nextjs";
import { useUser } from "@/components/auth/clerk-client";
import { coercePlan, type PlanId } from "@/lib/plans";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { useTheme } from "@/lib/context/theme-context";
import { useLocale } from "@/lib/context/locale-context";
import { holdClerkUi, preloadClerkUiWhenIdle, releaseClerkUi } from "@/components/auth/clerk-ui-gate";
import { modalAppearance, signUpReasonLine, type SignUpReason } from "@/components/auth/clerk-appearance";
import { setClerkLocale, setSignUpReasonLine } from "@/components/auth/clerk-localization";

export type { SignUpReason };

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
  /**
   * Opens Clerk's sign-up modal (it links to sign-in for a returning shopper).
   * The key actions — a like, "Save look" — ask a guest for this, not for
   * sign-in: most guests have no account yet (G2-24). The new account is then
   * sent on to the onboarding wizard by OnboardingGate.
   *
   * `reason` puts one line in the window saying what the account is for
   * ("Sign up to save this piece", G2-90). The window follows the site theme.
   */
  signUp: (reason?: SignUpReason) => void;
  logout: () => void;
  isLoggedIn: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  login: () => {},
  signUp: () => {},
  logout: () => {},
  isLoggedIn: false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { user: clerkUser, isLoaded } = useUser();
  const clerk = useClerk();
  // Clerk's window code (~215 KB) waits until a window opens; until then a
  // guest loads only the part that says who is signed in (G2-103). Here, in
  // render, so it is in place before ClerkProvider's own effect asks for it.
  holdClerkUi(clerk);
  // …and loads it ahead of the first tap once the page is done and the
  // browser is idle, so the sign-up window still opens at once.
  useEffect(() => preloadClerkUiWhenIdle(clerk), [clerk]);
  const { signOut, openSignIn, openSignUp } = clerk;
  const { theme } = useTheme();
  const { locale } = useLocale();
  // Clerk's forms and windows follow the site's language (G2-106). English
  // costs nothing; Ukrainian loads Clerk's own pack as a separate chunk.
  useEffect(() => {
    void setClerkLocale(clerk, locale);
  }, [clerk, locale]);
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
    releaseClerkUi(clerk);
    openSignIn({ appearance: modalAppearance(theme) });
  };

  // The line is set before the window opens and replaced on every call, so a
  // window opened for another reason (or none) never shows a stale one.
  const signUp = (reason?: SignUpReason) => {
    releaseClerkUi(clerk);
    void setSignUpReasonLine(clerk, reason ? signUpReasonLine(reason, locale) : undefined).then(() =>
      openSignUp({ appearance: modalAppearance(theme) }),
    );
  };

  const logout = () => {
    signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        signUp,
        logout,
        isLoggedIn: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
