import React from 'react';
import type { Metadata } from 'next';
import { getPublicCompanyStorefront } from '@/lib/api/public';
import CompanyStorefrontClient from './CompanyStorefrontClient';

export const dynamic = 'force-dynamic';

interface CompanyStorefrontPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CompanyStorefrontPageProps): Promise<Metadata> {
  const { slug } = await params;

  try {
    const res = await getPublicCompanyStorefront(slug);
    const company = res?.company;

    if (!company) {
      return {
        title: 'الشركة غير موجودة',
      };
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
  } catch {
    return {
      title: 'الشركات والمطورون العقاريون',
    };
  }
}

export default function CompanyStorefrontPage() {
  return <CompanyStorefrontClient />;
}
