import { redirect } from 'next/navigation';

import { LoginForm } from '@/components/auth/login-form';
import { GOOGLE_AUTH_ENABLED, TURNSTILE_ENABLED, TURNSTILE_SITE_KEY } from '@/lib/env';
import { getSessionUser } from '@/lib/session';

export const metadata = { title: 'ログイン' };

export default async function LoginPage() {
  if (await getSessionUser()) redirect('/dashboard');

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="text-center">
        <h1 className="text-2xl font-bold">ログイン / 新規登録</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          メールアドレスを入力すると、ログイン用のリンクをお送りします。
          <br />
          パスワードは必要ありません。
        </p>
      </div>

      <div className="mt-8">
        <LoginForm
          googleEnabled={GOOGLE_AUTH_ENABLED}
          turnstileSiteKey={TURNSTILE_ENABLED ? TURNSTILE_SITE_KEY : null}
        />
      </div>
    </main>
  );
}
