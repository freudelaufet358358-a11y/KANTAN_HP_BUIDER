import { createPage } from '@/lib/actions/pages';

export default async function NewPagePage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  await createPage(siteId);
}
