'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { updateSiteSettings, type ActionState } from '@/lib/actions/sites';
import { THEMES } from '@/lib/themes/config';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? '保存しています…' : '保存する'}
    </Button>
  );
}

export function SiteSettingsForm({
  siteId,
  rootDomain,
  slug,
  initial,
}: {
  siteId: string;
  rootDomain: string;
  slug: string;
  initial: {
    name: string;
    description: string;
    themeId: string;
    gaMeasurementId: string;
    searchConsoleToken: string;
    indexable: boolean;
  };
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    updateSiteSettings.bind(null, siteId),
    {},
  );

  return (
    <Card className="p-5">
      <h2 className="font-semibold">基本設定</h2>

      <form action={formAction} className="mt-5 space-y-5">
        <Field label="サイト名" required>
          <Input name="name" defaultValue={initial.name} maxLength={100} required />
        </Field>

        <Field label="サイトの説明" hint="検索結果やSNSでの共有時に表示されます。">
          <Textarea name="description" defaultValue={initial.description} maxLength={300} />
        </Field>

        <div>
          <span className="text-sm font-medium">アドレス</span>
          <p className="mt-1.5 rounded-lg bg-[var(--surface-muted)] px-3 py-2 font-mono text-sm">
            {slug}.{rootDomain}
          </p>
          {/*
            Changing the slug would break every existing link and every share
            of the site, so it is fixed after creation. Custom domains are the
            supported way to change the address.
          */}
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            アドレスは変更できません。別のアドレスを使いたい場合は独自ドメインをご利用ください。
          </p>
        </div>

        <Field label="テーマ">
          <Select name="themeId" defaultValue={initial.themeId}>
            {THEMES.map((theme) => (
              <option key={theme.id} value={theme.id}>
                {theme.name} — {theme.description}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Google アナリティクス測定ID"
          hint="例: G-XXXXXXXXXX。空欄なら計測タグは出力されません。"
        >
          <Input
            name="gaMeasurementId"
            defaultValue={initial.gaMeasurementId}
            placeholder="G-XXXXXXXXXX"
            maxLength={30}
          />
        </Field>

        <Field
          label="Search Console 確認コード"
          hint="google-site-verification の content の値のみを入力します。"
        >
          <Input
            name="searchConsoleToken"
            defaultValue={initial.searchConsoleToken}
            maxLength={200}
          />
        </Field>

        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            name="indexable"
            defaultChecked={initial.indexable}
            className="mt-1"
          />
          <span>
            検索エンジンに登録する
            <span className="block text-xs text-[var(--text-muted)]">
              オフにすると Google などの検索結果に表示されなくなります。
            </span>
          </span>
        </label>

        {state.error && <p className="text-sm text-red-600">{state.error}</p>}

        <SubmitButton />
      </form>
    </Card>
  );
}
