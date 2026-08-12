# セットアップ手順

Proxmox サーバーと Cloudflare で管理しているドメインを使って、
`〇〇〇〇.あなたのドメイン.com` でサイトを公開できるようにするまでの手順です。

所要時間の目安: **40〜60分**

---

## 全体像

```
インターネット
      │
      ▼
Cloudflare  ── DNS + 無料SSL + キャッシュ + Turnstile
      │        *.example.com を1本引くだけで全サイトが有効になる
      ▼
Cloudflare Tunnel (cloudflared)
      │        サーバーから外向きに接続するだけ
      │        → ポート開放も固定IPも不要
      ▼
Proxmox の VM / LXC (Docker Compose)
      caddy → app (Next.js) → postgres / valkey / minio
```

**この構成を選んだ理由**: Cloudflare の無料 Universal SSL は `*.example.com` の
第1階層を無料でカバーします。ワイルドカードの DNS レコードを1本引いておけば、
ユーザーがサイトを作った瞬間から DNS 作業ゼロで到達できます。

---

## 1. Proxmox に VM または LXC を用意する

推奨スペック（100サイト程度まで）:

| 項目 | 推奨 |
|---|---|
| CPU | 2〜4 vCPU |
| メモリ | 4GB（最低 2GB） |
| ディスク | 40GB 以上（画像が増えるので余裕を持って） |
| OS | Ubuntu 24.04 LTS または Debian 12 |

> **LXC を使う場合**: Docker を動かすため、コンテナを「特権なし + nesting 有効」に
> してください（Proxmox の Options → Features → `nesting=1`）。
> 迷う場合は VM のほうが確実です。

### Docker をインストール

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker "$USER"
newgrp docker
docker --version
```

---

## 2. リポジトリを配置する

```bash
sudo mkdir -p /opt/kantan
sudo chown "$USER" /opt/kantan
git clone <このリポジトリのURL> /opt/kantan
cd /opt/kantan
```

---

## 3. Cloudflare の DNS を設定する

Cloudflare ダッシュボード → 対象ドメイン → **DNS** で、次の3件を追加します。
値は手順4でトンネルを作ると自動で入るので、先にトンネルを作っても構いません。

| タイプ | 名前 | 内容 | プロキシ |
|---|---|---|---|
| CNAME | `@` | `<トンネルID>.cfargotunnel.com` | **プロキシ済み（オレンジ雲）** |
| CNAME | `app` | `<トンネルID>.cfargotunnel.com` | **プロキシ済み** |
| CNAME | `*` | `<トンネルID>.cfargotunnel.com` | **プロキシ済み** |

**`*` のレコードが今回の要です。** これ1本で `neko-blog.example.com` も
`ryokou-nikki.example.com` も、DNS を触らずに有効になります。

> プロキシ済み（オレンジ雲）のワイルドカードレコードは 2022年5月から
> Free プランでも使えます。灰色雲だと SSL もキャッシュも効きません。

### SSL の設定

**SSL/TLS → 概要** で暗号化モードを **フル** にします。

**SSL/TLS → エッジ証明書** で Universal SSL が **有効** であることを確認してください。
これが `*.example.com` の証明書を無料で発行します。

> ⚠️ 無料の Universal SSL がカバーするのは**サブドメイン1階層まで**です。
> `a.b.example.com` のような2階層は証明書の対象外になります。
> アプリ側でもドットを含むスラッグは登録できないようにしてあります。

---

## 4. Cloudflare Tunnel を作る

Cloudflare の **Zero Trust** ダッシュボード → **Networks → Tunnels** →
**Create a tunnel** → **Cloudflared** を選択し、名前（例: `kantan`）を付けます。

表示される**トンネルトークン**を控えてください（`eyJ...` で始まる長い文字列）。

続いて **Public Hostnames** タブで、次の3件を追加します。

| Subdomain | Domain | Service |
|---|---|---|
| （空欄） | `example.com` | `HTTP://caddy:80` |
| `app` | `example.com` | `HTTP://caddy:80` |
| `*` | `example.com` | `HTTP://caddy:80` |

> **順番が重要**: `*` は必ず最後にしてください。先頭にあると `app` への
> アクセスまで飲み込んでしまいます。

---

## 5. 環境変数を設定する

```bash
cp .env.example .env
nano .env
```

最低限、次の項目を埋めます。

```bash
# あなたのドメインに置き換える
ROOT_DOMAIN=example.com
APP_HOST=app.example.com
NEXTAUTH_URL=https://app.example.com

# パスワードを生成して設定
POSTGRES_PASSWORD=<openssl rand -base64 24 の結果>
AUTH_SECRET=<openssl rand -base64 32 の結果>
CRON_SECRET=<openssl rand -base64 24 の結果>
MINIO_ROOT_PASSWORD=<openssl rand -base64 24 の結果>
S3_SECRET_ACCESS_KEY=<MINIO_ROOT_PASSWORD と同じ値>

# 手順4で控えたトンネルトークン
TUNNEL_TOKEN=eyJ...

# 画像の公開URL（Caddy が /media を MinIO に中継します）
S3_PUBLIC_URL=https://app.example.com/media

# メール送信（ログインリンクの配信に必須）
EMAIL_SERVER_HOST=smtp.example.com
EMAIL_SERVER_PORT=587
EMAIL_SERVER_USER=...
EMAIL_SERVER_PASSWORD=...
EMAIL_FROM=no-reply@example.com
```

`DATABASE_URL` の中のパスワードも `POSTGRES_PASSWORD` と揃えてください。

一括生成するなら:

```bash
for v in POSTGRES_PASSWORD AUTH_SECRET CRON_SECRET MINIO_ROOT_PASSWORD; do
  echo "$v=$(openssl rand -base64 24)"
done
```

### メール送信について

ログインは**パスワードではなくメールのリンク**で行うため、SMTP の設定は必須です。
自前のメールサーバーがなければ、次のような送信サービスの無料枠で十分です。

- Resend（月3,000通まで無料）
- SendGrid
- Amazon SES
- Gmail の SMTP（アプリパスワードを使用。少人数向け）

---

## 6. 起動する

```bash
cd /opt/kantan
docker compose -f infra/docker-compose.yml --env-file .env up -d --build
```

初回はイメージのビルドに5〜10分かかります。状態を確認:

```bash
docker compose -f infra/docker-compose.yml --env-file .env ps
docker compose -f infra/docker-compose.yml --env-file .env logs -f app
```

データベースのマイグレーションはコンテナ起動時に自動で適用されます。

---

## 7. 動作確認

```bash
# トップページ
curl -I https://example.com

# 管理画面
curl -I https://app.example.com

# ワイルドカードが効いているか（存在しないサイトなので 404 が正解。
# 重要なのは証明書エラーが出ないこと）
curl -I https://test1234.example.com
```

`curl: (60) SSL certificate problem` が出る場合は、Universal SSL がまだ
発行中か、DNS レコードが灰色雲になっています。

ブラウザで `https://app.example.com` を開き、メールアドレスでログインしてください。

### 最初の管理者を作る

登録後、次のコマンドで自分を管理者に昇格させます。

```bash
docker compose -f infra/docker-compose.yml --env-file .env exec -T postgres \
  psql -U kantan -d kantan -c \
  "UPDATE \"User\" SET role='ADMIN' WHERE email='あなたのメールアドレス';"
```

`https://app.example.com/admin` が開けるようになります。

---

## 8. 予約公開のスケジューラを設定する

予約投稿を有効にするには、定期的に実行する設定が必要です。
サーバー上で `crontab -e` を実行し、次の行を追加します。

```cron
*/5 * * * * curl -sS -X POST -H "Authorization: Bearer <CRON_SECRET>" https://app.example.com/api/cron/publish-scheduled >/dev/null
```

`<CRON_SECRET>` は `.env` の値に置き換えてください。

---

## 9. バックアップを設定する

```bash
sudo mkdir -p /opt/kantan/backups
crontab -e
```

```cron
0 3 * * * /opt/kantan/infra/backup/pg-dump.sh >> /var/log/kantan-backup.log 2>&1
```

Proxmox 側でも VM のスナップショットを設定しておくと安心です
（**データセンター → バックアップ**）。

復元手順は [OPERATIONS.md](./OPERATIONS.md) を参照してください。

---

## 10. （任意）ボット対策を有効にする

Cloudflare ダッシュボード → **Turnstile** → **Add site** でウィジェットを作成し、
`.env` に追加します。

```bash
TURNSTILE_SITE_KEY=0x4AAA...
TURNSTILE_SECRET_KEY=0x4AAA...
```

未設定なら captcha は表示されません。身内だけで使う場合は不要です。

---

## 11. （任意）独自ドメインを有効にする

利用者が自分のドメイン（`myblog.jp` など）でサイトを公開できるようにします。
Cloudflare for SaaS の**カスタムホスト名100件までは無料**です。

1. Cloudflare ダッシュボード → **SSL/TLS → Custom Hostnames** で有効化
2. **My Profile → API Tokens** で以下の権限を持つトークンを作成
   - Zone → SSL and Certificates → Edit
   - Zone → Cache Purge → Edit
3. `.env` に追加:

```bash
CLOUDFLARE_API_TOKEN=<作成したトークン>
CLOUDFLARE_ZONE_ID=<ドメイン概要画面の右下に表示されるID>
CUSTOM_DOMAINS_ENABLED=true
CUSTOM_DOMAIN_CNAME_TARGET=cname.example.com
```

4. DNS に `cname` の CNAME レコードを追加（プロキシ済み、内容はトンネルと同じ）
5. 再起動: `docker compose -f infra/docker-compose.yml --env-file .env up -d`

> `CLOUDFLARE_API_TOKEN` は独自ドメインを使わない場合でも設定しておくと、
> 記事を公開したときに Cloudflare のキャッシュを自動で削除でき、
> 反映が速くなります。

---

## ローカルで開発する場合

```bash
docker compose -f infra/docker-compose.dev.yml up -d
cp .env.example .env   # ROOT_DOMAIN=localhost:3000 に書き換え
pnpm install
pnpm db:migrate
pnpm db:seed          # デモ用のサイトと記事を作成
pnpm dev
```

- 管理画面: http://app.localhost:3000
- デモサイト: http://neko-kurasu-hibi.localhost:3000
- 受信メール確認: http://localhost:8025 （Mailpit）

ブラウザは `*.localhost` を自動で 127.0.0.1 に解決するため、
hosts ファイルの編集は不要です。

---

## つまずきやすいところ

| 症状 | 原因と対処 |
|---|---|
| `https://xxx.example.com` で証明書エラー | Universal SSL が未発行、または DNS が灰色雲。オレンジ雲にする |
| サイトを作ったのに 404 | `*` の DNS レコード、またはトンネルの `*` ホスト名が未設定 |
| `a.b.example.com` が証明書エラー | 仕様。無料 SSL は1階層まで。アプリ側でも登録を禁止している |
| ログインメールが届かない | SMTP 設定を確認。`docker compose logs app` にエラーが出ていないか確認 |
| 画像がアップロードできない | MinIO の起動状態と `S3_PUBLIC_URL` を確認 |
| `app.example.com` が利用者サイトになる | トンネルの Public Hostname で `*` が `app` より上にある |
