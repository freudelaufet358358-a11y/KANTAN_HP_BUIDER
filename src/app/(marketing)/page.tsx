import { HowItWorks } from '@/components/marketing/how-it-works';
import { ButtonLink } from '@/components/ui/button';
import { APP_URL, ROOT_DOMAIN } from '@/lib/env';

const FEATURES = [
  {
    icon: '✍️',
    title: '書くことに集中できる',
    body: '見たままに書けるエディタ。書いている内容は自動で保存されるので、消えてしまう心配はありません。',
  },
  {
    icon: '🔗',
    title: 'アドレスは自動提案',
    body: '日本語のタイトルから、読みやすいローマ字のアドレスを候補として提案します。もちろん自分で決めることもできます。',
  },
  {
    icon: '📱',
    title: 'スマホからも追記',
    body: '外出先で思いついたことも、スマートフォンからそのまま書き足せます。',
  },
  {
    icon: '🖼',
    title: '写真もかんたん',
    body: 'ドラッグ&ドロップや貼り付けで追加できます。撮影地などの位置情報は自動で取り除かれます。',
  },
  {
    icon: '🔍',
    title: '検索にも強い',
    body: 'SNSで共有したときの画像を日本語で自動生成。sitemapやRSSの配信にも対応しています。',
  },
  {
    icon: '🌐',
    title: '独自ドメインも',
    body: 'お持ちのドメインをお使いいただけます。もちろん通信はすべて暗号化されます。',
  },
] as const;

export default function MarketingPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-20">
      <section className="text-center">
        <p className="text-sm font-medium text-brand-600">かんたんホームページビルダー</p>
        <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
          書きたいときに、すぐ書ける。
          <br />
          あなただけのブログを。
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-[var(--text-muted)]">
          専門知識はいりません。ブログのタイトルを入力するだけで、
          <br className="hidden sm:inline" />
          あなた専用のアドレスが自動で決まります。
        </p>

        <div className="mt-8 inline-flex flex-col items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-6 py-4">
          <span className="text-xs text-[var(--text-muted)]">たとえば「猫と暮らす日々」なら</span>
          {/* Breaks at the dot rather than mid-word on narrow screens. */}
          <code className="font-mono text-base font-semibold break-words text-brand-600 sm:text-lg">
            neko-kurasu-hibi.
            <wbr />
            {ROOT_DOMAIN}
          </code>
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <ButtonLink href={`${APP_URL}/login`} size="lg">
            無料ではじめる
          </ButtonLink>
          <ButtonLink href="#how-it-works" variant="secondary" size="lg">
            使い方を見る
          </ButtonLink>
        </div>
      </section>

      <HowItWorks rootDomain={ROOT_DOMAIN} />

      <section id="features" className="mt-32">
        <h2 className="text-center text-3xl font-bold tracking-tight">できること</h2>

        <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="rounded-xl border border-[var(--border)] p-6">
              <div className="text-3xl">{feature.icon}</div>
              <h3 className="mt-4 font-semibold">{feature.title}</h3>
              <p className="mt-2 text-sm text-[var(--text-muted)]">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-32 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-6 py-14 text-center">
        <h2 className="text-2xl font-bold tracking-tight">はじめてみませんか</h2>
        <p className="mt-3 text-[var(--text-muted)]">
          メールアドレスがあれば、すぐに始められます。
        </p>
        <div className="mt-8">
          <ButtonLink href={`${APP_URL}/login`} size="lg">
            無料ではじめる
          </ButtonLink>
        </div>
      </section>

      <footer className="mt-24 border-t border-[var(--border)] pt-8 text-center text-sm text-[var(--text-muted)]">
        <p>KANTAN HP BUILDER</p>
      </footer>
    </main>
  );
}
