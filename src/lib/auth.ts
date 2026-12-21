import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/security/password";
import { generateToken, hashToken } from "@/lib/security/tokens";
import { normalizeEmail } from "@/lib/utils";
import type { Role, UserStatus } from "@prisma/client";
import { AuthError } from "@/lib/errors";
import {
  clearLoginFailures,
  isAccountLocked,
  recordFailedLogin,
} from "@/server/auth/lockout";
import {
  shouldTouchSession,
  TOUCH_INTERVAL_MS,
} from "@/lib/session-touch";

export { shouldTouchSession, TOUCH_INTERVAL_MS };

const SESSION_INACTIVITY_MS = 8 * 60 * 60 * 1000;
const SESSION_VERIFY_CACHE_MS = 10_000;

type CachedSessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  sessionId: string;
  expiresAtMs: number;
  lastActiveAtMs: number;
  cachedAt: number;
};

const sessionCache = new Map<string, CachedSessionUser>();

function getCachedSession(sessionId: string, now: number): CachedSessionUser | null {
  const entry = sessionCache.get(sessionId);
  if (!entry) return null;
  if (
    now - entry.cachedAt > SESSION_VERIFY_CACHE_MS ||
    entry.expiresAtMs < now ||
    now - entry.lastActiveAtMs > SESSION_INACTIVITY_MS
  ) {
    sessionCache.delete(sessionId);
    return null;
  }
  return entry;
}

function setCachedSession(entry: CachedSessionUser) {
  if (sessionCache.size > 500) {
    sessionCache.clear();
  }
  sessionCache.set(entry.sessionId, entry);
}

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: Role;
      status: UserStatus;
      sessionId: string;
    };
  }

  interface User {
    role: Role;
    status: UserStatus;
    sessionId: string;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
    role?: Role;
    status?: UserStatus;
    sessionId?: string;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: SESSION_INACTIVITY_MS / 1000 },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = String(credentials?.email || "");
        const password = String(credentials?.password || "");
        if (!email || !password) {
          throw new AuthError("Invalid email or password");
        }

        const emailNormalized = normalizeEmail(email);
        const user = await prisma.user.findUnique({
          where: { emailNormalized },
        });

        if (!user || user.deletedAt) {
          throw new AuthError("Invalid email or password");
        }

        if (user.status === "SUSPENDED") {
          throw new AuthError("Invalid email or password");
        }

        if (isAccountLocked(user.lockedUntil)) {
          throw new AuthError("Invalid email or password");
        }

        const ok = await verifyPassword(user.passwordHash, password);
        if (!ok) {
          await recordFailedLogin(user.id);
          throw new AuthError("Invalid email or password");
        }

        const rawToken = generateToken(32);
        const session = await prisma.session.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(rawToken),
            expiresAt: new Date(Date.now() + SESSION_INACTIVITY_MS),
            lastActiveAt: new Date(),
          },
        });

        await clearLoginFailures(user.id);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          status: user.status,
          sessionId: session.id,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.status = user.status;
        token.sessionId = user.sessionId;
      }

      if (!token.sessionId || !token.id) {
        return {};
      }

      const now = Date.now();
      const cached = getCachedSession(token.sessionId, now);
      if (cached && !shouldTouchSession(new Date(cached.lastActiveAtMs), now)) {
        token.id = cached.id;
        token.email = cached.email;
        token.name = cached.name;
        token.role = cached.role;
        token.status = cached.status;
        token.sessionId = cached.sessionId;
        return token;
      }

      const session = await prisma.session.findUnique({
        where: { id: token.sessionId },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              status: true,
              deletedAt: true,
            },
          },
        },
      });

      if (
        !session ||
        session.revokedAt ||
        session.expiresAt.getTime() < now ||
        session.user.deletedAt ||
        session.user.status === "SUSPENDED"
      ) {
        sessionCache.delete(token.sessionId);
        return {};
      }

      const inactiveMs = now - session.lastActiveAt.getTime();
      if (inactiveMs > SESSION_INACTIVITY_MS) {
        sessionCache.delete(token.sessionId);
        await prisma.session.update({
          where: { id: session.id },
          data: { revokedAt: new Date() },
        });
        return {};
      }

      let effectiveLastActiveMs = session.lastActiveAt.getTime();
      let effectiveExpiresAtMs = session.expiresAt.getTime();

      if (shouldTouchSession(session.lastActiveAt, now)) {
        const touchBefore = new Date(now - TOUCH_INTERVAL_MS);
        await prisma.session.updateMany({
          where: {
            id: session.id,
            lastActiveAt: { lt: touchBefore },
          },
          data: {
            lastActiveAt: new Date(now),
            expiresAt: new Date(now + SESSION_INACTIVITY_MS),
          },
        });
        effectiveLastActiveMs = now;
        effectiveExpiresAtMs = now + SESSION_INACTIVITY_MS;
      }

      setCachedSession({
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: session.user.role,
        status: session.user.status,
        sessionId: session.id,
        expiresAtMs: effectiveExpiresAtMs,
        lastActiveAtMs: effectiveLastActiveMs,
        cachedAt: now,
      });

      token.id = session.user.id;
      token.email = session.user.email;
      token.name = session.user.name;
      token.role = session.user.role;
      token.status = session.user.status;
      token.sessionId = session.id;
      return token;
    },
    async session({ session, token }) {
      if (!token.id || !token.sessionId) {
        return { ...session, user: undefined as never };
      }
      session.user = {
        id: token.id,
        email: String(token.email || ""),
        name: String(token.name || ""),
        role: token.role as Role,
        status: token.status as UserStatus,
        sessionId: token.sessionId,
        emailVerified: null,
      } as typeof session.user;
      return session;
    },
  },
});

export const getCurrentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;
  return session.user;
});

export async function revokeCurrentSession() {
  const session = await auth();
  if (session?.user?.sessionId) {
    sessionCache.delete(session.user.sessionId);
    await prisma.session.update({
      where: { id: session.user.sessionId },
      data: { revokedAt: new Date() },
    });
  }
}

export async function revokeAllUserSessions(userId: string) {
  for (const [sid, entry] of sessionCache.entries()) {
    if (entry.id === userId) sessionCache.delete(sid);
  }
  await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
