/**
 * "How it works" — the flow from signing up to a published blog.
 *
 * The address derivation gets its own panel because it is the part visitors
 * cannot picture from a description alone: showing 猫と暮らす日々 broken into
 * morphemes, read, and reassembled explains in one glance what "アドレスを
 * 自動で提案" actually means.
 */

const STEPS = [
  {
    number: '1',
    title: 'メールアドレスを入力',
    body: 'パスワードは必要ありません。届いたメールのリンクをクリックすれば、それでログイン完了です。',
    detail: '覚えるものがないので、パスワードを忘れて入れなくなることもありません。',
  },
  {
    number: '2',
    title: 'ブログの名前を決める',
    body: '日本語のままで大丈夫です。名前を入力すると、アドレスの候補がその場で表示されます。',
    detail: '気に入らなければ自分で打ち込むこともできます。空いているかどうかも同時に分かります。',
  },
  {
    number: '3',
    title: '記事を書く',
    body: '見たままに書けるエディタです。「/」を押すと見出しや画像のメニューが開きます。',
    detail: '書いた内容は2秒ごとに自動で保存されます。うっかり閉じても消えません。',
  },
  {
    number: '4',
    title: '公開する',
    body: 'ボタンをひとつ押すだけ。あなたのアドレスで、すぐに誰でも読めるようになります。',
    detail: '日時を指定して予約公開したり、公開前に下書きを人に見せることもできます。',
  },
] as const;

/** The worked example: morpheme, its reading, and the romaji it becomes. */
const MORPHEMES = [
  { surface: '猫', reading: 'ネコ', romaji: 'neko' },
  { surface: 'と', reading: 'ト', romaji: null },
  { surface: '暮らす', reading: 'クラス', romaji: 'kurasu' },
  { surface: '日々', reading: 'ヒビ', romaji: 'hibi' },
] as const;

export function HowItWorks({ rootDomain }: { rootDomain: string }) {
  return (
    <section id="how-it-works" className="mt-32">
      <div className="text-center">
        <p className="text-sm font-medium text-brand-600">How it works</p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight">公開までの4ステップ</h2>
        <p className="mx-auto mt-4 max-w-xl text-[var(--text-muted)]">
          サーバーの知識も、HTMLの知識も要りません。
          <br className="hidden sm:inline" />
          早ければ5分で最初の記事を公開できます。
        </p>
      </div>

      <ol className="mt-14 grid gap-8 sm:grid-cols-2">
        {STEPS.map((step) => (
          <li key={step.number} className="flex gap-4">
            <span
              aria-hidden
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-base font-bold text-white"
            >
              {step.number}
            </span>

            <div className="min-w-0">
              <h3 className="font-bold">{step.title}</h3>
              <p className="mt-1.5 text-sm text-[var(--text-muted)]">{step.body}</p>
              <p className="mt-2 text-sm text-[var(--text-muted)]/80">{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>

      {/* The address derivation, spelled out. */}
      <div className="mt-16 overflow-hidden rounded-2xl border border-[var(--border)]">
        <div className="border-b border-[var(--border)] bg-[var(--surface-muted)] px-6 py-4 text-center">
          <h3 className="font-bold">アドレスはこうして決まります</h3>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            日本語の読みを解析して、ローマ字のアドレスに変換します。
          </p>
        </div>

        <div className="px-6 py-10">
          <div className="mx-auto flex max-w-lg flex-col items-center gap-5">
            <p className="text-xs text-[var(--text-muted)]">ブログの名前</p>

            <p className="text-2xl font-bold tracking-wide">猫と暮らす日々</p>

            <Arrow label="言葉の区切りと読みを判定" />

            <div className="flex flex-wrap items-start justify-center gap-2">
              {MORPHEMES.map((part) => (
                <div
                  key={part.surface}
                  className="rounded-lg border border-[var(--border)] px-3 py-2 text-center"
                >
                  <span className="block text-base font-medium">{part.surface}</span>
                  <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
                    {part.reading}
                  </span>
                </div>
              ))}
            </div>

            <Arrow label="ローマ字にして、助詞は省略" />

            <div className="flex flex-wrap items-center justify-center gap-1.5 font-mono text-sm">
              {MORPHEMES.map((part) => (
                <span
                  key={part.surface}
                  className={
                    part.romaji
                      ? 'rounded bg-brand-50 px-2 py-1 text-brand-700 dark:bg-brand-900/40 dark:text-brand-100'
                      : 'px-2 py-1 text-[var(--text-muted)] line-through opacity-60'
                  }
                >
                  {part.romaji ?? 'to'}
                </span>
              ))}
            </div>

            <Arrow label="できあがり" />

            {/*
              <wbr> offers a break at the dot so a narrow screen splits the
              address between the slug and the domain rather than mid-word.
            */}
            <p className="text-center font-mono text-base font-bold break-words text-brand-600 sm:text-lg">
              neko-kurasu-hibi.
              <wbr />
              {rootDomain}
            </p>

            <p className="max-w-md text-center text-xs text-[var(--text-muted)]">
              候補は複数ご用意します。「neko-to-kurasu-hibi」のように助詞を残した形や、
              「nekokurasuhibi」のようにつなげた形からも選べます。
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Arrow({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span aria-hidden className="text-lg leading-none text-[var(--text-muted)]">
        ↓
      </span>
      <span className="text-xs text-[var(--text-muted)]">{label}</span>
    </div>
  );
}
