'use client';

import { useActionState, useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/field';
import {
  addCustomDomain,
  refreshCustomDomain,
  removeCustomDomain,
  type DomainActionState,
} from '@/lib/actions/domains';

export interface DomainRow {
  id: string;
  hostname: string;
  sslStatus: 'PENDING' | 'ACTIVE' | 'FAILED';
  verifiedAt: string | null;
  lastError: string | null;
}

export function DomainManager({
  siteId,
  domains,
  cnameTarget,
  enabled,
}: {
  siteId: string;
  domains: DomainRow[];
  cnameTarget: string;
  enabled: boolean;
}) {
  const [state, formAction] = useActionState<DomainActionState, FormData>(
    addCustomDomain.bind(null, siteId),
    {},
  );
  const [pending, startTransition] = useTransition();
  const [rowMessage, setRowMessage] = useState<string | null>(null);

  if (!enabled) {
    return (
      <Card className="p-5">
        <h2 className="font-semibold">独自ドメイン</h2>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          この機能は現在利用できません。管理者にお問い合わせください。
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <h2 className="font-semibold">独自ドメイン</h2>
      <p className="mt-1 text-sm text-[var(--text-muted)]">
        お持ちのドメインでサイトを公開できます。
      </p>

      {domains.length > 0 && (
        <ul className="mt-5 space-y-3">
          {domains.map((domain) => (
            <li
              key={domain.id}
              className="rounded-lg border border-[var(--border)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-sm">{domain.hostname}</span>
                {domain.sslStatus === 'ACTIVE' ? (
                  <Badge tone="success">有効</Badge>
                ) : domain.sslStatus === 'FAILED' ? (
                  <Badge tone="danger">エラー</Badge>
                ) : (
                  <Badge tone="warning">設定待ち</Badge>
                )}
              </div>

              {domain.sslStatus !== 'ACTIVE' && (
                <div className="mt-3 rounded-lg bg-[var(--surface-muted)] p-3 text-xs">
                  <p className="font-medium">DNS に次のレコードを追加してください</p>
                  <p className="mt-2 font-mono">
                    種類: CNAME
                    <br />
                    名前: {domain.hostname}
                    <br />
                    値: {cnameTarget}
                  </p>
                  <p className="mt-2 text-[var(--text-muted)]">
                    反映には数分〜数時間かかることがあります。
                  </p>
                </div>
              )}

              {domain.lastError && (
                <p className="mt-2 text-xs text-red-600">{domain.lastError}</p>
              )}

              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const result = await refreshCustomDomain(siteId, domain.id);
                      setRowMessage(result.success ?? result.error ?? null);
                    })
                  }
                >
                  状態を確認
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const result = await removeCustomDomain(siteId, domain.id);
                      setRowMessage(result.success ?? result.error ?? null);
                    })
                  }
                >
                  削除
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {rowMessage && <p className="mt-3 text-sm text-[var(--text-muted)]">{rowMessage}</p>}

      <form action={formAction} className="mt-5 space-y-3">
        <Field label="ドメインを追加" hint="例: example.com / blog.example.com">
          <Input name="hostname" placeholder="example.com" inputMode="url" />
        </Field>

        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state.success && <p className="text-sm text-emerald-600">{state.success}</p>}

        <Button type="submit" variant="secondary" size="sm">
          追加する
        </Button>
      </form>
    </Card>
  );
}
