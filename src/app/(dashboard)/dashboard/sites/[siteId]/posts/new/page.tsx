import { createDraft } from '@/lib/actions/posts';

/**
 * "Write a post" is a link, not a form, so the draft row is created here and
 * the request redirects straight into the editor. One click from anywhere in
 * the dashboard to a cursor in the title field.
 */
export default async function NewPostPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  await createDraft(siteId);
}
