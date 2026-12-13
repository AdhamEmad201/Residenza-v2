import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Container } from '@/components/layout/Container';
import { PartnerOnboardingSection } from '@/components/companies/PartnerOnboardingSection';

export const metadata: Metadata = {
  title: 'أضف شركتك — انضم كشريك عقاري في ريزيدنزا سوهاج',
  description:
    'اعرض مشاريعك ووحداتك على خريطة سوهاج التفاعلية ووصل للمغتربين والمشترين الجادين مع بوسترات QR تلقائية وصفحة شركة رسمية موثقة — مجاناً لأول 10 شركات.',
  openGraph: {
    title: 'أضف شركتك | ريزيدنزا سوهاج للمطورين والشركات العقارية',
    description:
      'اعرض مشاريعك ووحداتك على خريطة سوهاج التفاعلية ووصل للمغتربين والمشترين الجادين. باقة الشريك المؤسس مجاناً لأول 10 شركات.',
    type: 'website',
    locale: 'ar_EG',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'أضف شركتك | ريزيدنزا سوهاج للمطورين والشركات العقارية',
    description:
      'اعرض مشاريعك ووحداتك على خريطة سوهاج التفاعلية مع بوسترات QR وصفحة شركة رسمية موثقة.',
  },
};

export default function PartnersPage() {
  return (
    <div className="bg-[#F8F6F2] text-[#2B2B2B]">
      {/* Dedicated B2B Hero Section */}
      <section className="relative overflow-hidden bg-[#2B2B2B] py-16 text-[#F8F6F2] sm:py-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -end-32 h-96 w-96 rounded-full bg-[#B08D57]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -start-32 h-96 w-96 rounded-full bg-[#EFE7DA]/10 blur-3xl"
        />

        <Container className="relative z-10">
          <div className="mx-auto max-w-4xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#B08D57]/40 bg-[#B08D57]/15 px-4 py-1.5 text-xs font-extrabold text-[#EFE7DA]">
              <span className="h-2 w-2 rounded-full bg-[#B08D57]" />
              بوابة المطورين والشركات العقارية · سوهاج وسوهاج الجديدة
            </span>

            <h1 className="mt-6 text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl sm:leading-[1.22]">
              اعرض مشاريعك ووحداتك على خريطة سوهاج التفاعلية ووصل للمغتربين والمشترين الجادين
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-[#EFE7DA]/85 sm:text-base">
              انضم إلى منصة ريزيدنزا العقارية الرائدة في محافظة سوهاج. حوّل وحداتك ومشاريعك إلى تجربة عرض فاخرة على الخريطة مع بوسترات سوشيال ميديا بباركود QR وصفحة شركة رسمية موثقة تزيد مبيعاتك وثقة عملائك.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <a
                href="#partner-onboarding-form"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#B08D57] px-8 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:bg-[#9B7A47] active:scale-[0.98]"
              >
                سجّل شركتك الآن مجاناً
              </a>
              <Link
                href="/companies"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/25 bg-white/5 px-7 py-3.5 text-sm font-bold text-[#F8F6F2] transition hover:bg-white/15"
              >
                تصفح دليل الشركات المعتمدة
              </Link>
            </div>

            <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              {[
                { val: '38+', label: 'منطقة وحي في سوهاج' },
                { val: 'HD', label: 'خريطة أقمار صناعية وشوارع' },
                { val: 'QR', label: 'بوسترات تسويقية بضغطة زر' },
                { val: '0%', label: 'عمولة على مبيعاتك المباشرة' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-4 backdrop-blur-sm"
                >
                  <div className="text-xl font-black text-[#B08D57] tabular-nums-west sm:text-2xl">
                    {stat.val}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#EFE7DA]/85">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* Value Pillars, Launch Pricing Tiers & Quick-Onboarding Form */}
      <Container className="py-16 sm:py-20">
        <PartnerOnboardingSection hideHeader />
      </Container>
    </div>
  );
}
