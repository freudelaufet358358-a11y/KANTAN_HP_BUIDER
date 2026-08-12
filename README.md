# KANTAN HP BUILDER

誰でも簡単にホームページとブログを作って公開できる、自己ホスト型のサービスです。

ブログのタイトルを入力すると、日本語から読みやすいローマ字のアドレスを自動で提案し、
`〇〇〇〇.あなたのドメイン.com` で即座に公開できます。

```
「猫と暮らす日々」  →  neko-kurasu-hibi.example.com
「東京散歩」        →  tokyo-sanpo.example.com
「カフェ巡り」      →  kafe-meguri.example.com
```

Proxmox サーバーと Cloudflare のドメインがあれば、**追加費用ゼロ**で運用できます。

---

## 特徴

### 書くことに集中できる
- 見たまま編集できるエディタ（太字・見出し・画像・リンク）
- `/` を打つとメニューが開き、キーワードは**かなでも検索できます**
- Markdown 記法（`## ` `- ` `> `）もそのまま使えます
- **2秒ごとに自動保存**。書きかけが消えることはありません
- 画像はドラッグ&ドロップ、貼り付け、スマホの写真からも追加できます
- 予約公開、下書きの共有プレビュー、スマホからの追記に対応

### アドレスが自動で決まる
- 漢字の読みを解析してローマ字に変換します（`日々` → `hibi`）
- 「そのまま」と「一般的な表記」の両方を候補として提示します
  （`東京` → `toukyou` と `tokyo`）
- 空き状況をその場で確認できます

### 公開に必要なものが揃っている
- 3種類のデザインテーマ、6色の配色、3種類の書体
- 固定ページとメニューの編集
- SNS 共有用の画像を**日本語で自動生成**
- sitemap.xml / RSS / JSON-LD / Google アナリティクス連携
- 独自ドメイン（`myblog.jp` など）にも対応

---

## はじめかた

**サーバーに導入する** → [docs/SETUP.md](docs/SETUP.md)（所要 40〜60分）

**運用・バックアップ・トラブル対応** → [docs/OPERATIONS.md](docs/OPERATIONS.md)

### ローカルで試す

```bash
docker compose -f infra/docker-compose.dev.yml up -d
cp .env.example .env      # ROOT_DOMAIN=localhost:3000 に変更
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- 管理画面 http://app.localhost:3000
- デモサイト http://neko-kurasu-hibi.localhost:3000
- 受信メール http://localhost:8025

---

## 構成

```
インターネット
      ▼
Cloudflare            DNS・無料SSL・キャッシュ
      │               *.example.com を1本引くだけ
      ▼
Cloudflare Tunnel     外向き接続のみ。ポート開放も固定IPも不要
      ▼
Proxmox の VM/LXC     Docker Compose
      caddy → app (Next.js) → postgres / valkey / minio
```

| 層 | 採用技術 |
|---|---|
| フレームワーク | Next.js 15 (App Router) + React 19 + TypeScript |
| データベース | PostgreSQL 16 + Prisma |
| キャッシュ | Valkey |
| 画像保存 | MinIO (S3互換) |
| 認証 | Auth.js — メールのリンク方式（パスワード不要） |
| エディタ | Tiptap |
| 日本語変換 | kuromoji + wanakana |
| スタイル | Tailwind CSS v4 |

### 設計上の要点

**サブドメインは1階層のみ。** Cloudflare の無料 Universal SSL がカバーするのは
`*.example.com` の第1階層までです。ドットを含むスラッグは resolve はしても
証明書が無効になるため、アプリ側で登録を禁止しています。

**テナントの判別は Host ヘッダで行います。** ミドルウェアが `Host` を見て
`/s/<host>/…` に内部リライトします。このパスは直接アクセスできてしまうため、
公開ページはリライト時に付与されるヘッダの有無で正当性を判定し、
ミドルウェアは受信時に同名ヘッダを必ず削除します。

**日付はキャッシュ境界を文字列で越えます。** `unstable_cache` は JSON で
シリアライズするため、`Date` はキャッシュミス時だけオブジェクトとして返り、
ヒット時には文字列になります。ISO 文字列に統一して型で保証しています。

---

## 開発

```bash
pnpm dev          # 開発サーバー
pnpm test         # ユニットテスト
pnpm typecheck    # 型チェック
pnpm build        # 本番ビルド
pnpm db:studio    # データベースをGUIで確認
```

### 主なディレクトリ

```
src/
  middleware.ts              Host によるテナント判別（設計の核）
  app/(marketing)/           サービスのLP
  app/(dashboard)/           管理画面・管理者機能
  app/s/[host]/              公開サイト
  app/api/                   OG画像・アップロード・cron
  lib/slug/                  日本語 → アドレス変換
  lib/tenant/                ホスト名の解決
  lib/editor/                エディタのスキーマとHTML生成
  lib/themes/                テーマ定義
  components/editor/         Tiptap 一式
infra/                       Docker・Caddy・Tunnel・バックアップ
docs/                        セットアップと運用
```

### テスト

67件のユニットテストがあります。特に重点を置いているのは:

- 日本語からのアドレス生成（漢字・かな・カナ・絵文字・記号のみ・超長文・空文字）
- サブドメインの検証（ドット禁止、予約語、長さ、punycode）
- Host ヘッダの解析（ネストしたサブドメイン、独自ドメイン、開発時のポート付き）
- 保存された本文の HTML 化（script ノード、onclick 属性、javascript: URL の除去）

---

## ライセンス

MIT
