import 'server-only';

import { NextResponse } from 'next/server';
import type { Site } from '@prisma/client';

import { db } from './db';
import { getSessionUser, type SessionUser } from './session';

/**
 * Ownership check for route handlers.
 *
 * The session helpers redirect on failure, which is right for pages but wrong
 * for fetch callers — a 302 to an HTML login page is far harder for the client
 * to handle than a JSON 401. This returns a response to hand back instead.
 */
export async function requireOwnedSiteApi(
  siteId: string,
): Promise<{ site: Site; user: SessionUser } | { response: NextResponse }> {
  const user = await getSessionUser();

  if (!user) {
    return {
      response: NextResponse.json({ error: 'ログインが必要です' }, { status: 401 }),
    };
  }

  if (!siteId) {
    return {
      response: NextResponse.json({ error: 'サイトが指定されていません' }, { status: 400 }),
    };
  }

  const site = await db.site.findFirst({ where: { id: siteId, ownerId: user.id } });

  if (!site) {
    // Deliberately the same status and message whether the site does not exist
    // or belongs to someone else, so this cannot be used to enumerate site ids.
    return {
      response: NextResponse.json({ error: 'サイトが見つかりません' }, { status: 404 }),
    };
  }

  return { site, user };
}
