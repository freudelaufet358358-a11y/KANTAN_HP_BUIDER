import { revalidateTag } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';

import { siteCacheTag } from '@/lib/cache-tags';
import { purgeSiteCache } from '@/lib/cloudflare/purge';
import { db } from '@/lib/db';
import { serverEnv } from '@/lib/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Publishes posts whose scheduled time has arrived.
 *
 * Driven by an external scheduler (see docs/OPERATIONS.md) rather than an
 * in-process timer, so it survives restarts and does not fire twice when more
 * than one container is running.
 */
export async function POST(request: NextRequest) {
  const secret = request.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!secret || secret !== serverEnv.cronSecret) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const due = await db.post.findMany({
    where: { status: 'SCHEDULED', scheduledAt: { lte: new Date() } },
    select: { id: true, scheduledAt: true, site: { select: { id: true, slug: true } } },
    take: 200,
  });

  if (due.length === 0) return NextResponse.json({ published: 0 });

  await db.$transaction(
    due.map((post) =>
      db.post.update({
        where: { id: post.id },
        data: {
          status: 'PUBLISHED',
          // Use the time the author chose, not the moment the job happened to
          // run, so the displayed date matches what they scheduled.
          publishedAt: post.scheduledAt ?? new Date(),
          scheduledAt: null,
        },
      }),
    ),
  );

  const siteIds = [...new Set(due.map((post) => post.site.id))];
  const slugs = [...new Set(due.map((post) => post.site.slug))];

  for (const siteId of siteIds) revalidateTag(siteCacheTag(siteId));
  await Promise.all(slugs.map((slug) => purgeSiteCache(slug)));

  return NextResponse.json({ published: due.length });
}
