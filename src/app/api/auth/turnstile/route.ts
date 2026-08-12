import { NextResponse, type NextRequest } from 'next/server';

import { TURNSTILE_ENABLED, serverEnv } from '@/lib/env';

export const runtime = 'nodejs';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Verifies a Turnstile token before the client is allowed to request a magic link. */
export async function POST(request: NextRequest) {
  if (!TURNSTILE_ENABLED) return NextResponse.json({ ok: true });

  const { token } = (await request.json().catch(() => ({}))) as { token?: string };
  if (!token) return NextResponse.json({ ok: false }, { status: 400 });

  const body = new URLSearchParams({
    secret: serverEnv.turnstileSecret,
    response: token,
  });

  const remoteIp = request.headers.get('cf-connecting-ip');
  if (remoteIp) body.set('remoteip', remoteIp);

  try {
    const response = await fetch(VERIFY_URL, { method: 'POST', body });
    const result = (await response.json()) as { success: boolean };

    return result.success
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ ok: false }, { status: 400 });
  } catch {
    // A Cloudflare outage should not lock everyone out of signing in.
    console.warn('[turnstile] verification request failed; allowing sign-in');
    return NextResponse.json({ ok: true });
  }
}
