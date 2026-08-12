# 運用ガイド

日々の運用、バックアップと復元、トラブル対応をまとめています。

---

## よく使うコマンド

`/opt/kantan` で実行します。毎回長いので、エイリアスを作っておくと楽です。

```bash
echo "alias kantan='docker compose -f /opt/kantan/infra/docker-compose.yml --env-file /opt/kantan/.env'" >> ~/.bashrc
source ~/.bashrc
```

| 目的 | コマンド |
|---|---|
| 状態を確認 | `kantan ps` |
| ログを見る | `kantan logs -f app` |
| 再起動 | `kantan restart app` |
| 全体を停止 | `kantan down` |
| 全体を起動 | `kantan up -d` |
| DB に接続 | `kantan exec postgres psql -U kantan -d kantan` |

---

## 更新のしかた

```bash
cd /opt/kantan
git pull
kantan up -d --build
```

マイグレーションはコンテナ起動時に自動で適用されます。

**更新前にバックアップを取ることを強く推奨します**:

```bash
/opt/kantan/infra/backup/pg-dump.sh
```

---

## バックアップ

### 対象は2つ

1. **PostgreSQL** — ユーザー、サイト、記事、設定（最重要）
2. **MinIO** — アップロードされた画像

記事のテキストはすべて PostgreSQL にあります。データベースさえ無事なら、
画像以外はすべて復元できます。

### 自動バックアップ

`infra/backup/pg-dump.sh` を cron で毎日実行します（[SETUP.md](./SETUP.md) の手順9）。
14日分を保持し、それより古いものは自動削除されます。
バックアップ後に gzip の整合性チェックを行い、壊れていれば削除して異常終了します。

### 画像のバックアップ

```bash
docker run --rm \
  -v kantan_minio_data:/data:ro \
  -v /opt/kantan/backups:/backup \
  alpine tar czf /backup/minio-$(date +%Y%m%d).tar.gz -C /data .
```

### 外部への退避（重要）

同じサーバーに置いたバックアップは、サーバーが壊れれば一緒に失われます。
別の場所へコピーしてください。

```bash
# 別マシンへ
rsync -avz /opt/kantan/backups/ backup-host:/backups/kantan/

# Proxmox Backup Server を使う場合は VM 単位のバックアップを設定
```

---

## 復元

### データベース

```bash
# 1. アプリを止める（書き込みを止めるため）
kantan stop app

# 2. 復元（--clean --if-exists 付きでダンプしてあるので上書きできます）
gunzip -c /opt/kantan/backups/kantan-20260812-030000.sql.gz | \
  kantan exec -T postgres psql -U kantan -d kantan

# 3. アプリを起動
kantan start app
```

### 画像

```bash
kantan stop minio
docker run --rm \
  -v kantan_minio_data:/data \
  -v /opt/kantan/backups:/backup \
  alpine sh -c "rm -rf /data/* && tar xzf /backup/minio-20260812.tar.gz -C /data"
kantan start minio
```

### 復元テストをしておく

**一度も試していない復元手順は、バックアップとは呼べません。**
導入直後に一度、検証用の VM で復元を通しておいてください。

---

## モニタリング

### ヘルスチェック

```bash
curl https://app.example.com/api/health
# {"status":"ok"}
```

`{"status":"degraded"}` が返る場合はデータベースに接続できていません。

### ディスク使用量

画像が増えると逼迫します。定期的に確認してください。

```bash
df -h
docker system df
```

不要になったイメージの削除:

```bash
docker image prune -a
```

### 容量を使っているサイトを調べる

```sql
SELECT slug, name, "storageUsed" / 1024 / 1024 AS mb, "postCount"
FROM "Site" ORDER BY "storageUsed" DESC LIMIT 20;
```

---

## モデレーション

`https://app.example.com/admin` で以下ができます。

- サイト・ユーザーの検索
- **サイト停止** — そのサイトだけ 404 になります
- **所有者停止** — そのユーザーの全サイトが 404 になり、ログアウトされます

停止は**削除ではありません**。データはそのまま残るので、誤操作しても元に戻せます。
操作には理由の入力が必須で、`AuditLog` テーブルに記録されます。

```sql
SELECT "createdAt", action, "targetType", "targetId", meta
FROM "AuditLog" ORDER BY "createdAt" DESC LIMIT 50;
```

### 管理者を追加する

```sql
UPDATE "User" SET role='ADMIN' WHERE email='someone@example.com';
```

---

## 予約公開が動かないとき

```bash
# 手動で実行してみる
curl -X POST -H "Authorization: Bearer <CRON_SECRET>" \
  https://app.example.com/api/cron/publish-scheduled
# {"published":3} のように返れば正常

# cron の設定を確認
crontab -l | grep publish-scheduled
```

`401` が返る場合は `CRON_SECRET` が `.env` と一致していません。

---

## トラブル対応

### サイトが表示されない

順に確認します。

```bash
# 1. コンテナは動いているか
kantan ps

# 2. アプリはエラーを出していないか
kantan logs --tail 100 app

# 3. トンネルは繋がっているか
kantan logs --tail 50 cloudflared

# 4. アプリ自身は応答するか（Cloudflare を経由しない確認）
kantan exec app node -e "require('http').get('http://127.0.0.1:3000/api/health',r=>{r.pipe(process.stdout)})"
```

4が成功して外から見えない場合は、Cloudflare 側（DNS・トンネル）の問題です。

### 特定のサイトだけ 404

```sql
SELECT slug, status FROM "Site" WHERE slug = 'problem-slug';
SELECT email, "suspendedAt" FROM "User" WHERE id =
  (SELECT "ownerId" FROM "Site" WHERE slug = 'problem-slug');
```

`status = SUSPENDED` か所有者が停止中でないか確認してください。

ホスト名の解決結果は Valkey に最大5分キャッシュされます。設定変更が
反映されないときは削除できます。

```bash
kantan exec valkey valkey-cli DEL "host:problem-slug.example.com"
```

### 記事を公開したのに反映されない

キャッシュが3層あります。上から順に疑ってください。

1. **ブラウザ** — スーパーリロード（Ctrl+Shift+R）
2. **Cloudflare エッジ** — ダッシュボード → キャッシュ → 「すべて削除」
   （`CLOUDFLARE_API_TOKEN` を設定していれば公開時に自動で削除されます）
3. **アプリ内キャッシュ** — `kantan restart app`

### メモリ不足

```bash
free -h
docker stats --no-stream
```

Next.js が最も消費します。逼迫している場合は VM のメモリを増やすか、
`infra/docker-compose.yml` の `app` に上限を設定してください。

```yaml
deploy:
  resources:
    limits:
      memory: 2G
```

### ディスクが満杯になった

```bash
# 何が消費しているか
du -sh /var/lib/docker/* | sort -h

# ログを切り詰める
docker compose -f infra/docker-compose.yml --env-file .env logs --tail 0 -f &
truncate -s 0 $(docker inspect --format='{{.LogPath}}' kantan-app-1)

# 古いイメージを削除
docker image prune -a
```

---

## セキュリティ運用

- **`.env` は絶対にコミットしない**（`.gitignore` 済み）
- Cloudflare の **WAF** と **Bot Fight Mode** を有効にしておく
- 不審な登録が続く場合は Turnstile を有効化する（[SETUP.md](./SETUP.md) の手順10）
- OS の更新を定期的に適用する

```bash
sudo apt update && sudo apt upgrade -y
```

### 全ユーザーを強制ログアウトさせたいとき

```sql
DELETE FROM "Session";
```

セッションはデータベース管理なので、これで即座に全員がログアウトされます。

---

## 容量とプランの調整

無料プランの上限は `src/lib/quota.ts` にまとまっています。

```ts
FREE: {
  maxSites: 1,
  maxPostsPerSite: 100,
  maxStorageBytes: 500MB,
  maxUploadBytes: 10MB,
  customDomains: false,
}
```

個別のユーザーを PRO に上げる場合:

```sql
UPDATE "Site" SET plan='PRO' WHERE slug='someones-blog';
```

値そのものを変えたい場合は `src/lib/quota.ts` を編集して再ビルドしてください。
