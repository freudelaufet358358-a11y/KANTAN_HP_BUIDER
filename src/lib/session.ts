import 'server-only';

import { redirect } from 'next/navigation';

import { auth } from './auth';
import { db } from './db';

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  role: 'USER' | 'ADMIN';
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  return {
    id: session.user.id,
    email: session.user.email ?? '',
    name: session.user.name ?? null,
    image: session.user.image ?? null,
    role: session.user.role,
  };
}

/** Redirects to the sign-in page when there is no session. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== 'ADMIN') redirect('/dashboard');
  return user;
}

/**
 * Loads a site the current user owns.
 *
 * Every dashboard route that touches a site must go through here — the site id
 * comes from the URL, so without an ownership check any signed-in user could
 * edit any site by guessing an id.
 */
export async function requireOwnedSite(siteId: string) {
  const user = await requireUser();

  const site = await db.site.findFirst({
    where: {
      id: siteId,
      // Admins are deliberately not granted edit access here; moderation
      // actions live in the admin area and are audit-logged.
      ownerId: user.id,
    },
  });

  if (!site) redirect('/dashboard');

  return { site, user };
}
