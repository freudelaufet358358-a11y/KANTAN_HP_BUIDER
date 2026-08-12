import { PrismaAdapter } from '@auth/prisma-adapter';
import NextAuth, { type DefaultSession } from 'next-auth';
import Google from 'next-auth/providers/google';
import Nodemailer from 'next-auth/providers/nodemailer';

import { db } from './db';
import { GOOGLE_AUTH_ENABLED, serverEnv } from './env';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      role: 'USER' | 'ADMIN';
    } & DefaultSession['user'];
  }
}

/**
 * Authentication.
 *
 * Magic links are the primary method: there are no passwords to store, reset
 * or leak, and signing in is a single click for non-technical users. Google is
 * offered when credentials are configured.
 *
 * Sessions are database-backed so that suspending a user takes effect on their
 * next request rather than whenever a JWT happens to expire.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: 'database' },
  pages: {
    signIn: '/login',
    verifyRequest: '/login/verify',
    error: '/login/error',
  },
  providers: [
    Nodemailer({
      server: {
        host: serverEnv.email.host,
        port: serverEnv.email.port,
        auth: serverEnv.email.user
          ? { user: serverEnv.email.user, pass: serverEnv.email.password }
          : undefined,
      },
      from: serverEnv.email.from,
      // Long enough to survive a slow mail relay, short enough to limit reuse.
      maxAge: 30 * 60,
    }),
    ...(GOOGLE_AUTH_ENABLED
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
  ],
  callbacks: {
    session({ session, user }) {
      session.user.id = user.id;
      session.user.role = (user as { role?: 'USER' | 'ADMIN' }).role ?? 'USER';
      return session;
    },
    async signIn({ user }) {
      // A suspended account keeps its data but cannot start a new session.
      if (!user.id) return true;
      const record = await db.user.findUnique({
        where: { id: user.id },
        select: { suspendedAt: true },
      });
      return !record?.suspendedAt;
    },
  },
});
