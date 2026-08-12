import { z } from 'zod';

/** Per-post and per-page SEO overrides. Empty fields fall back to the content. */
export const SeoSchema = z.object({
  title: z.string().max(120).optional(),
  description: z.string().max(300).optional(),
  ogImageUrl: z.string().url().optional(),
  noindex: z.boolean().optional(),
});

export type Seo = z.infer<typeof SeoSchema>;

export function parseSeo(value: unknown): Seo {
  const result = SeoSchema.safeParse(value ?? {});
  return result.success ? result.data : {};
}
