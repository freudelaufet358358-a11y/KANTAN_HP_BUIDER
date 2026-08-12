'use client';

import { signIn } from 'next-auth/react';
import Script from 'next/script';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';

declare global {
  interface Window {
    turnstile?: {
      render: (selector: string, options: Record<string, unknown>) => void;
    };
  }
}

export function LoginForm({
  googleEnabled,
  turnstileSiteKey,
}: {
  googleEnabled: boolean;
  turnstileSiteKey: string | null;
}) {
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (turnstileSiteKey) {
      const token = new FormData(event.currentTarget).get('cf-turnstile-response');
      if (!token) {
        setError('確認が完了していません。少し待ってからもう一度お試しください。');
        return;
      }

      const verification = await fetch('/api/auth/turnstile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
      });

      if (!verification.ok) {
        setError('確認に失敗しました。ページを再読み込みしてお試しください。');
        return;
      }
    }

    setPending(true);
    try {
      await signIn('nodemailer', { email, callbackUrl: '/dashboard' });
    } catch {
      setError('送信に失敗しました。時間をおいてお試しください。');
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="メールアドレス" required>
          <Input
            type="email"
            name="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
            disabled={pending}
          />
        </Field>

        {turnstileSiteKey && (
          <>
            <Script
              src="https://challenges.cloudflare.com/turnstile/v0/api.js"
              strategy="lazyOnload"
            />
            <div className="cf-turnstile" data-sitekey={turnstileSiteKey} data-language="ja" />
          </>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <Button type="submit" size="lg" className="w-full" disabled={pending || !email}>
          {pending ? '送信しています…' : 'ログイン用リンクを送る'}
        </Button>
      </form>

      {googleEnabled && (
        <>
          <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
            <span className="h-px flex-1 bg-[var(--border)]" />
            または
            <span className="h-px flex-1 bg-[var(--border)]" />
          </div>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={() => signIn('google', { callbackUrl: '/dashboard' })}
          >
            Google でログイン
          </Button>
        </>
      )}
    </div>
  );
}
