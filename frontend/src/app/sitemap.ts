import type { MetadataRoute } from 'next';
import { getPublicCompanies, getPublicProperties } from '@/lib/api/public';

export const dynamic = 'force-dynamic';

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://residenza.company'
).replace(/\/+$/, '');

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${siteUrl}/properties`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${siteUrl}/companies`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${siteUrl}/categories`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${siteUrl}/locations`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${siteUrl}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${siteUrl}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
  ];

  try {
    const [propertiesRes, companies] = await Promise.all([
      getPublicProperties({ per_page: 100, sort: 'newest' }),
      getPublicCompanies({ per_page: 100 }),
    ]);

    const propertyRoutes: MetadataRoute.Sitemap = (propertiesRes.items ?? [])
      .filter((p) => Boolean(p.slug))
      .map((p) => ({
        url: `${siteUrl}/properties/${p.slug}`,
        lastModified: p.published_at ? new Date(p.published_at) : now,
        changeFrequency: 'daily',
        priority: 0.85,
      }));

    const companyRoutes: MetadataRoute.Sitemap = (companies ?? [])
      .filter((c) => Boolean(c.slug))
      .map((c) => ({
        url: `${siteUrl}/companies/${c.slug}`,
        lastModified: c.updated_at ? new Date(c.updated_at) : now,
        changeFrequency: 'weekly',
        priority: 0.75,
      }));

    return [...staticRoutes, ...propertyRoutes, ...companyRoutes];
  } catch {
    return staticRoutes;
  }
}
