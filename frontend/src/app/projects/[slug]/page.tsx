import React, { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Container } from '@/components/layout/Container';
import { PropertyCard } from '@/components/marketplace/PropertyCard';
import { getPublicProjectBySlug } from '@/lib/api/public';
import { resolveMediaUrl } from '@/lib/utils/media';
import { formatPriceEgp } from '@/lib/utils/format';

export const dynamic = 'force-dynamic';

const PROJECT_TYPE_LABELS: Record<string, string> = {
  compound: 'كمبوند سكني',
  mall: 'مول تجاري',
  tower: 'برج سكني / إداري',
  other: 'مشروع عقاري',
};

interface ProjectDetailPageProps {
  params: Promise<{ slug: string }>;
}

const getCachedProject = cache((slug: string) => getPublicProjectBySlug(slug));

export async function generateMetadata({
  params,
}: ProjectDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const res = await getCachedProject(slug);
  if (!res?.project) {
    notFound();
  }

  const { project, company } = res;
  const desc =
    project.description?.trim() ||
    `تصفح الوحدات المتاحة والأسعار في مشروع ${project.name} (${project.location}) من ${company?.name || 'ريزيدنزا سوهاج'}.`;

  return {
    title: `${project.name} | ${company?.name || 'ريزيدنزا سوهاج'}`,
    description: desc,
    openGraph: {
      title: `${project.name} | ريزيدنزا سوهاج`,
      description: desc,
      type: 'website',
      locale: 'ar_EG',
    },
  };
}

export default async function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  const { slug } = await params;
  const res = await getCachedProject(slug);

  if (!res?.project) {
    notFound();
  }

  const { project, company, properties } = res;
  const coverUrl = resolveMediaUrl(project.cover_url, project.cover_path);
  const logoUrl = resolveMediaUrl(project.logo_url, project.logo_path);
  const masterplanUrl = resolveMediaUrl(project.masterplan_url, project.masterplan_path);

  return (
    <div className="py-8 pb-20 sm:py-12">
      <Container className="space-y-8">
        {/* Breadcrumb */}
        <nav
          aria-label="مسار التنقل"
          className="inline-flex flex-wrap items-center gap-2 rounded-full bg-[#F3EAD8] px-5 py-2 text-xs font-semibold text-[#5C5855]"
        >
          <Link href="/" className="hover:text-[#2B2B2B]">
            الرئيسية
          </Link>
          <span>/</span>
          <Link href="/companies" className="hover:text-[#2B2B2B]">
            الشركات والمطورون
          </Link>
          {company && (
            <>
              <span>/</span>
              <Link href={`/companies/${company.slug}`} className="hover:text-[#2B2B2B]">
                {company.name}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="font-bold text-[#9F7753]">{project.name}</span>
        </nav>

        {/* Project Hero Card */}
        <section className="overflow-hidden rounded-3xl bg-white shadow-ambient-lg">
          <div className="relative h-56 w-full bg-[#2B2B2B] sm:h-72">
            {coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={coverUrl}
                alt={project.name}
                className="h-full w-full object-cover opacity-80"
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-[#2B2B2B] via-[#403E3D] to-[#9F7753]/60" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#2B2B2B]/90 via-[#2B2B2B]/30 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex items-end gap-4">
                  {logoUrl && (
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-white bg-white shadow-md sm:h-20 sm:w-20">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={logoUrl}
                        alt={`شعار ${project.name}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-[#B08D57] px-3 py-0.5 font-extrabold text-white">
                        {PROJECT_TYPE_LABELS[project.type || 'compound'] || 'مشروع عقاري'}
                      </span>
                      <span className="rounded-full bg-white/15 px-3 py-0.5 font-bold text-[#EFE7DA]">
                        {project.location}
                      </span>
                    </div>
                    <h1 className="mt-2 text-2xl font-black text-white sm:text-4xl">
                      {project.name}
                    </h1>
                  </div>
                </div>

                {company && (
                  <Link
                    href={`/companies/${company.slug}`}
                    className="inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-xs font-extrabold text-[#2B2B2B] shadow-sm transition hover:bg-[#EFE7DA]"
                  >
                    <span>المطور: {company.name}</span>
                    {company.is_verified && <span className="text-[#136F48]">✔</span>}
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Key Project Metrics */}
          <div className="grid grid-cols-2 gap-4 border-b border-[#EFE7DA] bg-[#FAF7F2] p-6 sm:grid-cols-4 sm:px-8 tabular-nums-west">
            <div>
              <span className="text-xs font-semibold text-[#7D7772]">الوحدات المتاحة</span>
              <p className="mt-1 text-xl font-black text-[#2B2B2B]">
                {properties.length} وحدة
              </p>
            </div>
            {project.min_total_price !== null && project.min_total_price !== undefined && (
              <div>
                <span className="text-xs font-semibold text-[#7D7772]">تبدأ الأسعار من</span>
                <p className="mt-1 text-xl font-black text-[#9F7753]">
                  {formatPriceEgp(project.min_total_price)}
                </p>
              </div>
            )}
            {project.base_price_per_sqm !== null &&
              project.base_price_per_sqm !== undefined &&
              project.base_price_per_sqm > 0 && (
                <div>
                  <span className="text-xs font-semibold text-[#7D7772]">سعر المتر الأساسي</span>
                  <p className="mt-1 text-xl font-black text-[#2B2B2B]">
                    {formatPriceEgp(project.base_price_per_sqm)} / م²
                  </p>
                </div>
              )}
            {project.default_maintenance_rate_percent !== null &&
              project.default_maintenance_rate_percent !== undefined && (
                <div>
                  <span className="text-xs font-semibold text-[#7D7772]">وديعة الصيانة</span>
                  <p className="mt-1 text-xl font-black text-[#2B2B2B]">
                    {project.default_maintenance_rate_percent}%
                  </p>
                </div>
              )}
          </div>

          {(project.description || (project.premium_rules && project.premium_rules.length > 0)) && (
            <div className="space-y-4 p-6 sm:p-8">
              {project.description && (
                <p className="max-w-3xl text-sm leading-relaxed text-[#403E3D]">
                  {project.description}
                </p>
              )}

              {project.premium_rules && project.premium_rules.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className="text-xs font-bold text-[#7D7772]">بنود التميز في المشروع:</span>
                  {project.premium_rules.map((rule, idx) => (
                    <span
                      key={`${rule.label}-${idx}`}
                      className="rounded-full bg-[#EFE7DA] px-3 py-1 text-xs font-bold text-[#2B2B2B] tabular-nums-west"
                    >
                      {rule.label} (+{rule.percent}%)
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Masterplan Preview (if available) */}
        {masterplanUrl && (
          <section className="rounded-3xl bg-white p-6 shadow-ambient sm:p-8">
            <h2 className="text-lg font-extrabold text-[#2B2B2B]">
              المخطط العام للمشروع (Masterplan)
            </h2>
            <div className="mt-4 overflow-hidden rounded-2xl border border-[#EFE7DA]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={masterplanUrl}
                alt={`المخطط العام لمشروع ${project.name}`}
                className="max-h-[480px] w-full object-contain bg-[#FAF7F2]"
              />
            </div>
          </section>
        )}

        {/* Units Grid */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-[#B08D57]">
                وحدات {project.name}
              </span>
              <h2 className="mt-1 text-2xl font-black text-[#2B2B2B]">
                الوحدات المتاحة داخل المشروع ({properties.length})
              </h2>
            </div>
            {company && (
              <Link
                href={`/companies/${company.slug}`}
                className="rounded-full border border-[#CEB38F] bg-white px-5 py-2 text-xs font-bold text-[#2B2B2B] transition hover:bg-[#EFE7DA]"
              >
                عرض كل وحدات {company.name} ←
              </Link>
            )}
          </div>

          {properties.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {properties.map((prop) => (
                <PropertyCard key={prop.id} property={prop} />
              ))}
            </div>
          ) : (
            <div className="rounded-3xl bg-white p-10 text-center text-sm font-bold text-[#7D7772] shadow-ambient">
              لا توجد وحدات منشورة داخل هذا المشروع حالياً.
            </div>
          )}
        </section>
      </Container>
    </div>
  );
}
