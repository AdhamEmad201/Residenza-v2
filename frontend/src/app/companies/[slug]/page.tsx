import React, { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublicCompanyStorefront } from '@/lib/api/public';
import CompanyStorefrontClient from './CompanyStorefrontClient';

export const dynamic = 'force-dynamic';

interface CompanyStorefrontPageProps {
  params: Promise<{ slug: string }>;
}

const getCachedCompanyStorefront = cache((slug: string) =>
  getPublicCompanyStorefront(slug)
);

export async function generateMetadata({
  params,
}: CompanyStorefrontPageProps): Promise<Metadata> {
  const { slug } = await params;
  const res = await getCachedCompanyStorefront(slug);
  const company = res?.company;

  if (!company) {
    notFound();
  }

  const description =
    company.bio?.trim() ||
    `استكشف مشروعات وعقارات ${company.name} المعتمدة في محافظة سوهاج وسوهاج الجديدة عبر منصة ريزيدنزا.`;

  return {
    title: `${company.name} — متجر عقاري معتمد`,
    description,
    openGraph: {
      title: `${company.name} | ريزيدنزا سوهاج`,
      description,
      type: 'website',
      locale: 'ar_EG',
    },
  };
}

export default async function CompanyStorefrontPage({
  params,
}: CompanyStorefrontPageProps) {
  const { slug } = await params;
  const res = await getCachedCompanyStorefront(slug);

  if (!res?.company) {
    notFound();
  }

  return <CompanyStorefrontClient />;
}
