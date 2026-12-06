/** Stand-in for @clerk/nextjs/server in scripts/billing-check: users live in a Map. */
export const users = new Map<string, { publicMetadata: Record<string, unknown> }>();
export const session: { userId: string | null } = { userId: null };

export async function clerkClient() {
  return {
    users: {
      async getUser(id: string) {
        const u = users.get(id);
        if (!u) throw new Error(`fake clerk: no user ${id}`);
        return { id, publicMetadata: { ...u.publicMetadata } };
      },
      async updateUserMetadata(id: string, patch: { publicMetadata: Record<string, unknown> }) {
        const u = users.get(id) ?? { publicMetadata: {} };
        u.publicMetadata = { ...patch.publicMetadata };
        users.set(id, u);
        return { id, publicMetadata: u.publicMetadata };
      },
      async getUserList() {
        return { data: [] };
      },
    },
  };
}

export async function auth() {
  return { userId: session.userId };
}
