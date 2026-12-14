"use client";

// sign_up and sign_in. The site signs people in with Clerk's own forms and
// modals (components/auth/AuthForm, lib/context/auth-context), which give no
// "done" callback, and Google sign-in comes back through a redirect. So the
// event is read off the account instead, on whatever page the visitor lands:
// a session that started in the last few minutes is a sign-in, and one on an
// account made in those minutes is a sign-up.
//
// Each sign-in is sent once: its time is remembered on the device. A visitor
// who was already signed in before this shipped is remembered silently — their
// sign-in is not fresh, so nothing is sent.

import { useEffect } from "react";
import { useUser } from "@/components/auth/clerk-client";
import { track } from "./track";

const SEEN_KEY = "goo_auth_seen";
const FRESH_MS = 10 * 60 * 1000;

/** Which event a just-seen sign-in is, or null when it is not a fresh one. */
export function authEvent(
  createdAt: number | null,
  lastSignInAt: number | null,
  now: number,
): "sign_up" | "sign_in" | null {
  const at = lastSignInAt ?? createdAt;
  if (at == null || now - at > FRESH_MS) return null;
  return createdAt != null && now - createdAt <= FRESH_MS ? "sign_up" : "sign_in";
}

// Clerk gives a Date; a number is taken too.
function toMs(d: Date | number | null | undefined): number | null {
  if (d == null) return null;
  const ms = new Date(d).getTime();
  return Number.isFinite(ms) ? ms : null;
}

export function useAuthEvents(): void {
  const { user, isLoaded } = useUser();
  const id = user?.id ?? null;
  const createdAt = toMs(user?.createdAt);
  const lastSignInAt = toMs(user?.lastSignInAt);

  useEffect(() => {
    if (!isLoaded || !id) return;
    const key = `${id}:${lastSignInAt ?? createdAt ?? ""}`;
    try {
      if (localStorage.getItem(SEEN_KEY) === key) return;
      localStorage.setItem(SEEN_KEY, key);
    } catch {
      return; // no storage, no way to send it only once
    }
    const event = authEvent(createdAt, lastSignInAt, Date.now());
    if (event) track(event);
  }, [isLoaded, id, createdAt, lastSignInAt]);
}
