'use client';

import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { setSiteStatus, setUserSuspended } from '@/lib/actions/admin';

export interface AdminSite {
  id: string;
  slug: string;
  name: string;
  status: 'ACTIVE' | 'SUSPENDED';
  url: string;
  postCount: number;
  storage: string;
  createdAt: string;
  ownerId: string;
  ownerEmail: string;
  ownerSuspended: boolean;
}

export function AdminSiteRow({ site }: { site: AdminSite }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  /** A written reason is required so the audit log stays meaningful. */
  const withReason = (action: (reason: string) => Promise<{ error?: string }>) => () => {
    const reason = window.prompt('理由を入力してください（監査ログに記録されます）');
    if (!reason?.trim()) return;

    startTransition(async () => {
      const result = await action(reason.trim());
      setMessage(result.error ?? '更新しました。');
    });
  };

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={site.url}
              target="_blank"
              rel="noreferrer"
              className="truncate font-medium hover:underline"
            >
              {site.name}
            </a>
            {site.status === 'SUSPENDED' && <Badge tone="danger">サイト停止中</Badge>}
            {site.ownerSuspended && <Badge tone="danger">所有者停止中</Badge>}
          </div>

          <p className="mt-1 truncate font-mono text-xs text-[var(--text-muted)]">{site.slug}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {site.ownerEmail} ・ 記事 {site.postCount} ・ {site.storage} ・ {site.createdAt}
          </p>
        </div>

        <div className="flex shrink-0 gap-2">
          <Button
            size="sm"
            variant={site.status === 'SUSPENDED' ? 'secondary' : 'danger'}
            disabled={pending}
            onClick={withReason((reason) =>
              setSiteStatus(site.id, site.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED', reason),
            )}
          >
            {site.status === 'SUSPENDED' ? 'サイト再開' : 'サイト停止'}
          </Button>

          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={withReason((reason) =>
              setUserSuspended(site.ownerId, !site.ownerSuspended, reason),
            )}
          >
            {site.ownerSuspended ? '所有者再開' : '所有者停止'}
          </Button>
        </div>
      </div>

      {message && <p className="mt-2 text-xs text-[var(--text-muted)]">{message}</p>}
    </Card>
  );
}
