'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/field';
import { createSite, type ActionState } from '@/lib/actions/sites';

import { SubdomainPicker } from './subdomain-picker';

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending || disabled}>
      {pending ? '作成しています…' : 'サイトを作成する'}
    </Button>
  );
}

export function CreateSiteForm({ rootDomain }: { rootDomain: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(createSite, {});
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');

  return (
    <form action={formAction} className="space-y-6">
      <Field
        label="ブログ・サイトの名前"
        required
        hint="あとから変更できます。日本語のままで大丈夫です。"
        error={state.fieldErrors?.name}
      >
        <Input
          name="name"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="例: 猫と暮らす日々"
          maxLength={100}
          required
          autoFocus
        />
      </Field>

      <SubdomainPicker
        title={title}
        rootDomain={rootDomain}
        value={slug}
        onChange={setSlug}
        error={state.fieldErrors?.slug}
      />
      <input type="hidden" name="slug" value={slug} />

      <Field label="サイトの説明" hint="検索結果に表示されます。空欄でも構いません。">
        <Textarea
          name="description"
          placeholder="例: 保護猫2匹との暮らしを記録しています。"
          maxLength={300}
        />
      </Field>

      {state.error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {state.error}
        </p>
      )}

      <SubmitButton disabled={!title.trim() || !slug.trim()} />
    </form>
  );
}
