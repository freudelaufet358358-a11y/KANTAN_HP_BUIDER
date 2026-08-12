import { ButtonLink } from '@/components/ui/button';

export const metadata = { title: 'ログインできませんでした' };

/** Maps Auth.js error codes to messages a non-technical user can act on. */
const MESSAGES: Record<string, string> = {
  Verification: 'このリンクは有効期限が切れているか、すでに使用されています。もう一度お試しください。',
  AccessDenied: 'このアカウントはご利用いただけません。',
  Configuration: 'サーバーの設定に問題があります。管理者にお問い合わせください。',
};

export default async function LoginErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const message = (error && MESSAGES[error]) ?? 'ログイン中に問題が発生しました。';

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12 text-center">
      <div className="text-5xl">⚠️</div>
      <h1 className="mt-6 text-2xl font-bold">ログインできませんでした</h1>
      <p className="mt-3 text-sm text-[var(--text-muted)]">{message}</p>
      <div className="mt-8">
        <ButtonLink href="/login">ログイン画面に戻る</ButtonLink>
      </div>
    </main>
  );
}
