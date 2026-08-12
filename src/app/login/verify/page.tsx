export const metadata = { title: 'メールを確認してください' };

export default function VerifyRequestPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12 text-center">
      <div className="text-5xl">📮</div>
      <h1 className="mt-6 text-2xl font-bold">メールを送信しました</h1>
      <p className="mt-3 text-sm text-[var(--text-muted)]">
        メールに記載されたリンクをクリックすると、ログインが完了します。
        <br />
        このページは閉じていただいて構いません。
      </p>
      <p className="mt-6 text-xs text-[var(--text-muted)]">
        メールが届かない場合は、迷惑メールフォルダをご確認ください。
      </p>
    </main>
  );
}
