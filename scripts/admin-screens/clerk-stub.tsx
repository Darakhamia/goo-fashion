"use client";
// Harness-only stand-in for @clerk/nextjs: a signed-in super admin, no network.
import type { ReactNode } from "react";

const user = {
  id: "user_harness_admin",
  fullName: "Dara Admin",
  firstName: "Dara",
  emailAddresses: [{ emailAddress: "admin@example.com" }],
  primaryEmailAddress: { emailAddress: "admin@example.com" },
  publicMetadata: { plan: "pro", isAdmin: true },
  createdAt: new Date("2026-01-10").getTime(),
  imageUrl: "",
  // The public /profile reads and saves the style profile here (scripts/site-screens).
  unsafeMetadata: {},
  update: async () => {},
  // /subscribe reloads the user after the bank's page (scripts/site-screens/analytics-events.js).
  reload: async () => {},
};

export function ClerkProvider({ children }: { children: ReactNode; publishableKey?: string }) {
  return <>{children}</>;
}
// A guest instead, in the browser only, when the page carries the cookie
// `harness-guest=1` (scripts/site-screens/header-check.mjs: the guest header).
function guest() {
  return typeof document !== "undefined" && document.cookie.split("; ").includes("harness-guest=1");
}
export function useUser() {
  return guest() ? { user: null, isLoaded: true, isSignedIn: false } : { user, isLoaded: true, isSignedIn: true };
}
export function useAuth() {
  return guest()
    ? { userId: null, isLoaded: true, isSignedIn: false, getToken: async () => null }
    : { userId: user.id, isLoaded: true, isSignedIn: true, getToken: async () => "harness" };
}
export function useClerk() {
  return { signOut: () => {}, openSignIn: () => {}, openSignUp: () => {} };
}
export function SignedIn({ children }: { children: ReactNode }) {
  return guest() ? null : <>{children}</>;
}
export function SignedOut({ children }: { children?: ReactNode }) {
  return guest() ? <>{children}</> : null;
}
export function SignIn() {
  return null;
}
export function SignUp() {
  return null;
}
