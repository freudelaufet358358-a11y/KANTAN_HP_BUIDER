import { PrismaClient } from '@prisma/client';

/**
 * Development seed: one verified user with a site and a few posts, so the
 * dashboard and public rendering can be exercised without signing in.
 *
 * Idempotent — safe to re-run.
 */
const db = new PrismaClient();

const DEMO_EMAIL = 'demo@example.com';

/** Minimal Tiptap document for seeded posts. */
function doc(paragraphs: string[]) {
  return {
    type: 'doc',
    content: paragraphs.map((text) => ({
      type: 'paragraph',
      content: [{ type: 'text', text }],
    })),
  };
}

function html(paragraphs: string[]) {
  return paragraphs.map((text) => `<p>${text}</p>`).join('');
}

async function main() {
  const user = await db.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: {
      email: DEMO_EMAIL,
      name: 'デモユーザー',
      emailVerified: new Date(),
      role: 'ADMIN',
    },
  });

  const site = await db.site.upsert({
    where: { slug: 'neko-kurasu-hibi' },
    update: {},
    create: {
      ownerId: user.id,
      slug: 'neko-kurasu-hibi',
      name: '猫と暮らす日々',
      description: '保護猫2匹との暮らしを記録しています。',
      themeId: 'minimal',
    },
  });

  await db.navItem.upsert({
    where: { id: `${site.id}-home` },
    update: {},
    create: { id: `${site.id}-home`, siteId: site.id, label: 'ホーム', href: '/', order: 0 },
  });

  const posts = [
    {
      slug: 'hajimemashite',
      title: 'はじめまして',
      excerpt: 'このブログをはじめた理由について。',
      body: [
        'はじめまして。保護猫のミケとクロと暮らしています。',
        'このブログでは、日々のちょっとした出来事を書いていこうと思います。',
      ],
    },
    {
      slug: 'neko-no-asagohan',
      title: '猫の朝ごはん事情',
      excerpt: '2匹それぞれ好みが違って大変です。',
      body: [
        'ミケはウェットフードしか食べません。クロはカリカリ派です。',
        '毎朝2種類用意するのが日課になりました。',
      ],
    },
    {
      slug: 'shitagaki-no-hanashi',
      title: '下書き中の記事',
      excerpt: 'まだ公開していません。',
      body: ['これは下書きです。'],
      draft: true,
    },
  ];

  for (const post of posts) {
    await db.post.upsert({
      where: { siteId_slug: { siteId: site.id, slug: post.slug } },
      update: {},
      create: {
        siteId: site.id,
        authorId: user.id,
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        contentJson: doc(post.body),
        contentHtml: html(post.body),
        status: post.draft ? 'DRAFT' : 'PUBLISHED',
        publishedAt: post.draft ? null : new Date(),
      },
    });
  }

  await db.site.update({
    where: { id: site.id },
    data: { postCount: await db.post.count({ where: { siteId: site.id } }) },
  });

  await db.page.upsert({
    where: { siteId_slug: { siteId: site.id, slug: 'about' } },
    update: {},
    create: {
      siteId: site.id,
      slug: 'about',
      title: 'このサイトについて',
      contentJson: doc(['猫との暮らしを記録している個人ブログです。']),
      contentHtml: html(['猫との暮らしを記録している個人ブログです。']),
      status: 'PUBLISHED',
    },
  });

  console.log(`Seeded ${DEMO_EMAIL} with site "${site.name}" (${site.slug})`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
