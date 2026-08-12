import { NextResponse, type NextRequest } from 'next/server';

import { db } from '@/lib/db';
import { ROOT_DOMAIN } from '@/lib/env';
import { rateLimit } from '@/lib/rate-limit';
import { getSessionUser } from '@/lib/session';
import { generateSubdomainCandidates, validateSubdomain } from '@/lib/slug';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export interface SubdomainSuggestion {
  slug: string;
  available: boolean;
}

export interface SuggestResponse {
  rootDomain: string;
  suggestions: SubdomainSuggestion[];
  /** Set when the caller supplied an explicit slug that failed validation. */
  error?: string;
}

/**
 * Suggests subdomains for a blog title, and reports whether each is free.
 *
 * Two modes:
 *   ?title=猫と暮らす日々  → ranked candidates generated from the title
 *   ?slug=neko-blog        → availability of one specific slug
 *
 * The UI calls this on a debounce as the user types.
 */
export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  // Each call runs the tokenizer and hits the database; keep it cheap to abuse.
  const limit = await rateLimit(`suggest:${user.id}`, { limit: 60, windowSeconds: 60 });
  if (!limit.ok) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const params = request.nextUrl.searchParams;
  const title = params.get('title')?.slice(0, 200) ?? '';
  const slug = params.get('slug')?.slice(0, 100) ?? '';

  if (slug) {
    const validation = validateSubdomain(slug);
    if (!validation.valid) {
      return NextResponse.json<SuggestResponse>({
        rootDomain: ROOT_DOMAIN,
        suggestions: [],
        error: validation.message,
      });
    }

    const taken = await isTaken(slug.trim().toLowerCase());
    return NextResponse.json<SuggestResponse>({
      rootDomain: ROOT_DOMAIN,
      suggestions: [{ slug: slug.trim().toLowerCase(), available: !taken }],
    });
  }

  if (!title.trim()) {
    return NextResponse.json<SuggestResponse>({ rootDomain: ROOT_DOMAIN, suggestions: [] });
  }

  const candidates = await generateSubdomainCandidates(title);
  const suggestions = await Promise.all(
    candidates.map(async (candidate) => ({
      slug: candidate,
      available: !(await isTaken(candidate)),
    })),
  );

  return NextResponse.json<SuggestResponse>({ rootDomain: ROOT_DOMAIN, suggestions });
}

async function isTaken(slug: string): Promise<boolean> {
  const existing = await db.site.findUnique({ where: { slug }, select: { id: true } });
  return existing !== null;
}
