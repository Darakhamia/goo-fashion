// Stand-only replacement for @clerk/nextjs/server (G2-03): the visitor is a
// signed-in super admin and Clerk's user list is DB_SPEED_USERS made-up people.
// Every backend call is reported to the proxy log, so the count of Clerk calls
// per screen is measured the same way as database queries. DB_SPEED_CLERK_MS
// adds the wait a real call to Clerk's API costs. Never copy into src/.
const USERS = Number(process.env.DB_SPEED_USERS) || 300;
const WAIT = Number(process.env.DB_SPEED_CLERK_MS) || 0;
const PROXY = process.env.SUPABASE_URL || "http://localhost:3302";
const ME = "user_harness_admin";

function makeUser(i: number | string) {
  const id = typeof i === "number" ? `user_${i}` : i;
  const n = Number(String(id).replace(/\D/g, "")) || 0;
  return {
    id,
    firstName: id === ME ? "Dara" : `User${n}`,
    lastName: id === ME ? "Admin" : "Test",
    fullName: id === ME ? "Dara Admin" : `User${n} Test`,
    emailAddresses: [{ id: `em_${n}`, emailAddress: id === ME ? "admin@example.com" : `user${n}@example.com` }],
    primaryEmailAddressId: `em_${n}`,
    primaryEmailAddress: { emailAddress: id === ME ? "admin@example.com" : `user${n}@example.com` },
    imageUrl: "",
    createdAt: Date.now() - n * 3_600_000,
    lastSignInAt: Date.now() - n * 60_000,
    lastActiveAt: Date.now() - n * 60_000,
    banned: false,
    locked: false,
    publicMetadata: id === ME ? { plan: "pro", isAdmin: true } : { plan: ["free", "free", "basic", "pro"][n % 4] },
    unsafeMetadata: {},
    privateMetadata: {},
  };
}

async function call<T>(method: string, result: () => T): Promise<T> {
  const started = Date.now();
  if (WAIT) await new Promise((r) => setTimeout(r, WAIT));
  const out = result();
  fetch(`${PROXY}/__clerk`, { method: "POST", body: JSON.stringify({ method, ms: Date.now() - started }) }).catch(() => {});
  return out;
}

const users = {
  getUserList: (p: { limit?: number; offset?: number; userId?: string[]; query?: string } = {}) =>
    call(`users.getUserList(limit=${p.limit ?? 10}, offset=${p.offset ?? 0}${p.userId ? `, userId×${p.userId.length}` : ""})`, () => {
      const all = p.userId ? p.userId.map(makeUser) : Array.from({ length: USERS }, (_, i) => makeUser(i));
      const offset = p.offset ?? 0;
      return { data: all.slice(offset, offset + (p.limit ?? 10)), totalCount: all.length };
    }),
  getUser: (id: string) => call("users.getUser", () => makeUser(id)),
  getCount: () => call("users.getCount", () => USERS),
  updateUser: (id: string) => call("users.updateUser", () => makeUser(id)),
  updateUserMetadata: (id: string) => call("users.updateUserMetadata", () => makeUser(id)),
};

export type User = ReturnType<typeof makeUser>;
export async function clerkClient() {
  return { users };
}
export async function auth() {
  return { userId: ME, sessionId: "sess_stand", sessionClaims: { metadata: { isAdmin: true, plan: "pro" } }, getToken: async () => "stand" };
}
export async function currentUser() {
  return makeUser(ME);
}
export function clerkMiddleware() {
  return () => undefined;
}
export function createRouteMatcher() {
  return () => false;
}
