import { NextResponse, type NextRequest } from 'next/server';

import { db } from '@/lib/db';
import { limitsFor } from '@/lib/quota';
import { rateLimit } from '@/lib/rate-limit';
import { requireOwnedSiteApi } from '@/lib/api-auth';
import { UploadError, storeImage } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Uploads an image for a site the caller owns. */
export async function POST(request: NextRequest) {
  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: 'リクエストを読み取れませんでした' }, { status: 400 });
  }

  const siteId = String(formData.get('siteId') ?? '');
  const file = formData.get('file');

  const auth = await requireOwnedSiteApi(siteId);
  if ('response' in auth) return auth.response;
  const { site, user } = auth;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'ファイルが選択されていません' }, { status: 400 });
  }

  const limit = await rateLimit(`upload:${user.id}`, { limit: 120, windowSeconds: 3600 });
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'アップロードが続いています。しばらく待ってからお試しください。' },
      { status: 429 },
    );
  }

  const limits = limitsFor(site.plan);

  if (file.size > limits.maxUploadBytes) {
    return NextResponse.json(
      { error: `1枚あたり ${Math.floor(limits.maxUploadBytes / 1024 / 1024)}MB までです` },
      { status: 413 },
    );
  }

  if (Number(site.storageUsed) + file.size > limits.maxStorageBytes) {
    return NextResponse.json(
      { error: '保存できる容量の上限に達しました。不要な画像を削除してください。' },
      { status: 413 },
    );
  }

  try {
    const stored = await storeImage(site.id, {
      buffer: Buffer.from(await file.arrayBuffer()),
      mime: file.type,
      name: file.name,
    });

    await db.$transaction([
      db.media.create({
        data: {
          siteId: site.id,
          uploadedById: user.id,
          key: stored.key,
          url: stored.url,
          mime: stored.mime,
          size: stored.size,
          width: stored.width,
          height: stored.height,
        },
      }),
      // Charge the stored size, not the uploaded size — re-encoding usually
      // makes the file considerably smaller.
      db.site.update({
        where: { id: site.id },
        data: { storageUsed: { increment: BigInt(stored.size) } },
      }),
    ]);

    return NextResponse.json({
      url: stored.url,
      width: stored.width,
      height: stored.height,
    });
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('[media] upload failed:', error);
    return NextResponse.json({ error: 'アップロードに失敗しました' }, { status: 500 });
  }
}
