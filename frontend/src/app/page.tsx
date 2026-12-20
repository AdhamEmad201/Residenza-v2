import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Briefcase,
  Building,
  Building2,
  Home,
  LandPlot,
  LayoutGrid,
  MapPin,
  Store,
  Trees,
  type LucideIcon,
} from 'lucide-react';
import { Container } from '@/components/layout/Container';
import { ScrollReveal } from '@/components/motion/ScrollReveal';
import { AnimatedCounter } from '@/components/motion/AnimatedCounter';
import {
  getPublicCategories,
  getPublicCompanies,
  getPublicLocations,
  getPublicProperties,
  getPublicSiteConfig,
  PROPERTY_TYPE_LABELS,
} from '@/lib/api/public';
import { BACKEND_URL } from '@/lib/api/client';
import { PropertyCard } from '@/components/marketplace/PropertyCard';
import { BuyerRequestBanner } from '@/components/marketplace/BuyerRequestModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { SohagLuxuryMap } from '@/components/map/SohagLuxuryMap';

export const dynamic = 'force-dynamic';

const DESTINATION_IMAGES = [
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1600573472589-003525b2b729?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1600585152220-90363fe7e115?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=800&q=80',
];

const DEFAULT_HERO_IMAGE =
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80';
const DEFAULT_HERO_SUBTITLE =
  'عقارات سكنية وتجارية وإدارية وأراضٍ مراجَعة البيانات في سوهاج وسوهاج الجديدة، مع فصل واضح بين سعر الكاش وإجمالي التقسيط.';

function getCategoryVisualMeta(category: {
  name_ar: string;
  slug: string;
  property_type: string;
}): { Icon: LucideIcon; description: string } {
  const text = `${category.name_ar} ${category.slug} ${category.property_type}`.toLowerCase();

  if (text.includes('فيلا') || text.includes('villa')) {
    return { Icon: Home, description: 'فيلات مستقلة وتوين هاوس' };
  }
  if (text.includes('أرض') || text.includes('ارض') || text.includes('land')) {
    return { Icon: LandPlot, description: 'أراضي بناء واستثمار' };
  }
  if (text.includes('محل') || text.includes('تجار') || text.includes('shop') || text.includes('commercial')) {
    return { Icon: Store, description: 'محلات بمواقع حيوية' };
  }
  if (
    text.includes('إداري') ||
    text.includes('اداري') ||
    text.includes('عياد') ||
    text.includes('مكتب') ||
    text.includes('office') ||
    text.includes('clinic')
  ) {
    return { Icon: Briefcase, description: 'مكاتب وعيادات طبية' };
  }
  if (text.includes('عمارة') || text.includes('عماره') || text.includes('building')) {
    return { Icon: Building, description: 'عمارات استثمارية كاملة' };
  }
  if (
    text.includes('شاليه') ||
    text.includes('استراح') ||
    text.includes('chalet') ||
    text.includes('resort')
  ) {
    return { Icon: Trees, description: 'استراحات ومناطق هادئة' };
  }
  if (text.includes('شقة') || text.includes('شقق') || text.includes('apartment')) {
    return { Icon: Building2, description: 'شقق جاهزة وتقسيط' };
  }

  return { Icon: Building2, description: 'وحدات مختارة في سوهاج' };
}

function getDestinationSubtitle(nameAr: string): string {
  if (nameAr.includes('الجديدة') || nameAr.includes('الكوامل')) {
    return 'امتداد عمراني وكمبوندات حديثة';
  }
  if (nameAr.includes('الشرق') || nameAr.includes('الغرب') || nameAr.includes('مدينة سوهاج')) {
    return 'قلب المدينة وخدمات متكاملة';
  }
  if (nameAr.includes('أخميم') || nameAr.includes('الكوثر')) {
    return 'مناطق سكنية واستثمارية واعدة';
  }
  if (nameAr.includes('طهطا') || nameAr.includes('جرجا') || nameAr.includes('البلينا')) {
    return 'مراكز حيوية وفرص تجارية وسكنية';
  }
  return 'وحدات سكنية واستثمارية معتمدة';
}

export default async function HomePage() {
  const [propertiesResult, categories, locationRoots, companies, siteConfig] = await Promise.all([
    getPublicProperties({ per_page: 6, sort: 'newest' }),
    getPublicCategories(),
    getPublicLocations(),
    getPublicCompanies({ per_page: 6 }),
    getPublicSiteConfig(),
  ]);

  const heroBanner = siteConfig?.hero_banner;
  const customHeroTitle = heroBanner?.title?.trim() || '';
  const heroSubtitle = heroBanner?.subtitle?.trim() || DEFAULT_HERO_SUBTITLE;
  const heroImageRaw = heroBanner?.image?.trim() || '';
  const heroImageSrc = heroImageRaw
    ? heroImageRaw.startsWith('http')
      ? heroImageRaw
      : `/storage/${heroImageRaw.replace(/^\/+/, '')}`
    : heroBanner?.image_url?.trim() || DEFAULT_HERO_IMAGE;

  const sohagRoot = locationRoots[0];
  const primaryLocations = sohagRoot?.children?.slice(0, 8) || locationRoots.slice(0, 8);

  return (
    <div className="space-y-10 pb-8 sm:space-y-16 sm:pb-12 lg:space-y-24">
      {/* Full-Bleed Living Luxury Hero Stage + Floating Glassmorphic Search Capsule */}
      <section className="pt-2 sm:pt-6">
        <Container>
          <div className="bg-nile-luxury relative overflow-hidden rounded-3xl shadow-ambient-lg">
            {/* Ken Burns Cinematic Architectural Photograph */}
            <div className="absolute inset-0 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={heroImageSrc}
                alt={customHeroTitle || 'مشروع عقاري في محافظة سوهاج، منصة RESIDENZA'}
                decoding="async"
                fetchPriority="high"
                className="animate-kenburns h-full w-full object-cover opacity-65"
              />
              <div className="bg-hero-vignette absolute inset-0" />
            </div>

            {/* Hero Foreground Typography & Atmosphere */}
            <div className="relative z-10 px-4 pt-6 pb-16 sm:px-12 sm:pt-16 sm:pb-28 lg:px-16 lg:pt-20 lg:pb-32">
              <div className="max-w-3xl overflow-hidden">
                <div className="hero-enter-1 inline-flex max-w-full flex-wrap items-center gap-2 rounded-full bg-[#2B2B2B]/88 px-3.5 py-1 text-[11px] font-bold text-[#FAF7F2] sm:px-4 sm:py-1.5 sm:text-xs">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#22C55E]" aria-hidden="true" />
                  <span>معتمد للنشر، تمت مراجعة البيانات</span>
                  <span className="hidden text-white/40 sm:inline">•</span>
                  <span className="hidden text-[#CEB38F] sm:inline">سوهاج وسوهاج الجديدة</span>
                </div>

                <h1 className="hero-enter-2 mt-5 max-w-full break-words pb-1 text-3xl font-bold leading-[1.3] tracking-tight text-white sm:text-4xl lg:text-[42px] xl:text-5xl">
                  {customHeroTitle ? (
                    customHeroTitle
                  ) : (
                    <>
                      عقارات سوهاج وسوهاج الجديدة
                      <br className="hidden sm:block" />{' '}
                      بأسعار واضحة{' '}
                      <span className="inline-block border-b-2 border-[#D4AF6A]/75 pb-0.5 text-[#D4AF6A]">
                        وخرائط دقيقة
                      </span>
                    </>
                  )}
                </h1>

                <p className="hero-enter-3 mt-4 line-clamp-3 max-w-xl text-sm leading-relaxed text-white/90 sm:mt-5 sm:line-clamp-none sm:text-base lg:text-lg">
                  {heroSubtitle}
                </p>

                {/* Compact Single-Row Stat Strip (Mobile) */}
                <div className="hero-enter-4 mt-5 flex items-center justify-between gap-2 rounded-2xl bg-[#2B2B2B]/88 px-3.5 py-2.5 text-[11px] text-white/90 tabular-nums-west sm:hidden">
                  <span className="font-extrabold text-white">
                    <AnimatedCounter target={propertiesResult.meta.total} suffix="+" />{' '}
                    <span className="font-normal text-white/75">عقار</span>
                  </span>
                  <span className="text-white/30">•</span>
                  <span className="font-extrabold text-[#CEB38F]">
                    <AnimatedCounter target={38} />{' '}
                    <span className="font-normal text-white/75">وجهة</span>
                  </span>
                  <span className="text-white/30">•</span>
                  <span className="font-bold text-white">كاش وتقسيط</span>
                </div>

                {/* Floating Stat Pills (Desktop) */}
                <dl className="hero-enter-4 mt-6 hidden flex-wrap items-center gap-3 tabular-nums-west sm:flex">
                  <div className="rounded-2xl border border-white/10 bg-[#2B2B2B]/88 px-4 py-2.5">
                    <dt className="text-[11px] text-white/75">عقارات معتمدة</dt>
                    <dd className="text-xl font-extrabold text-white">
                      <AnimatedCounter target={propertiesResult.meta.total} suffix="+" />
                    </dd>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-[#2B2B2B]/88 px-4 py-2.5">
                    <dt className="text-[11px] text-white/75">وجهة في سوهاج</dt>
                    <dd className="text-xl font-extrabold text-[#CEB38F]">
                      <AnimatedCounter target={38} />
                    </dd>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-[#2B2B2B]/88 px-4 py-2.5">
                    <dt className="text-[11px] text-white/75">نظام التسعير</dt>
                    <dd className="text-sm font-bold text-white">كاش وتقسيط منفصل</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>

          {/* Floating Glassmorphic Search Capsule */}
          <div className="hero-enter-capsule relative z-20 mx-auto -mt-10 max-w-5xl px-1 sm:-mt-16 sm:px-6">
            <div className="rounded-3xl bg-white/95 p-4 shadow-capsule backdrop-blur-md sm:p-7">
              {/* Quick-Filter Category Pills */}
              <div className="mb-4 flex flex-col gap-2.5 sm:mb-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap">
                  <span className="shrink-0 text-xs font-bold text-[#7D7772] sm:me-1">
                    تصفح سريع:
                  </span>
                  <Link
                    href="/properties?property_type=residential"
                    className="shrink-0 whitespace-nowrap rounded-full bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-bold text-[#403E3D] transition-all hover:bg-[#403E3D] hover:text-white"
                  >
                    شقق وفيلات سكنية
                  </Link>
                  <Link
                    href="/properties?property_type=commercial"
                    className="shrink-0 whitespace-nowrap rounded-full bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-bold text-[#403E3D] transition-all hover:bg-[#403E3D] hover:text-white"
                  >
                    محلات ومقرات تجارية
                  </Link>
                  <Link
                    href="/properties?property_type=administrative"
                    className="shrink-0 whitespace-nowrap rounded-full bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-bold text-[#403E3D] transition-all hover:bg-[#403E3D] hover:text-white"
                  >
                    مكاتب وعيادات إدارية
                  </Link>
                  <Link
                    href="/properties?property_type=land"
                    className="shrink-0 whitespace-nowrap rounded-full bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-bold text-[#403E3D] transition-all hover:bg-[#403E3D] hover:text-white"
                  >
                    أراضي استثمارية
                  </Link>
                  <Link
                    href="/properties?payment_method=cash_or_installment"
                    className="shrink-0 whitespace-nowrap rounded-full bg-[#F3EAD8] px-3.5 py-1.5 text-xs font-bold text-[#8A6346] transition hover:bg-[#9F7753] hover:text-white sm:hidden"
                  >
                    متاح تقسيط مرن
                  </Link>
                </div>

                <Link
                  href="/properties?payment_method=cash_or_installment"
                  className="hidden rounded-full bg-[#F3EAD8] px-3.5 py-1.5 text-center text-xs font-bold text-[#8A6346] transition hover:bg-[#9F7753] hover:text-white sm:inline-block"
                >
                  متاح تقسيط مرن
                </Link>
              </div>

              {/* Search Capsule Form */}
              <form
                action="/properties"
                method="GET"
                aria-label="البحث السريع في سجل العقارات"
                className="grid grid-cols-2 gap-2.5 md:grid-cols-12 md:gap-3"
              >
                <div className="col-span-2 rounded-2xl bg-[#FAF7F2] px-4 py-2.5 md:col-span-4">
                  <label
                    htmlFor="hero-q"
                    className="block text-[11px] font-bold text-[#7D7772]"
                  >
                    الموقع أو الكود المرجعي
                  </label>
                  <input
                    id="hero-q"
                    name="q"
                    type="text"
                    placeholder="سوهاج الجديدة، الكوثر، RES-2026..."
                    className="mt-0.5 w-full bg-transparent text-sm font-bold text-[#403E3D] placeholder:font-normal placeholder:text-[#7D7772] focus:outline-none"
                  />
                </div>

                <div className="col-span-1 rounded-2xl bg-[#FAF7F2] px-3.5 py-2.5 md:col-span-3 md:px-4">
                  <label
                    htmlFor="hero-tx"
                    className="block text-[11px] font-bold text-[#7D7772]"
                  >
                    نوع العرض
                  </label>
                  <select
                    id="hero-tx"
                    name="transaction_type"
                    defaultValue=""
                    className="mt-0.5 w-full bg-transparent text-xs font-bold text-[#403E3D] focus:outline-none sm:text-sm"
                  >
                    <option value="">للبيع والإيجار</option>
                    <option value="sale">للبيع (تملك)</option>
                    <option value="rent">للإيجار</option>
                  </select>
                </div>

                <div className="col-span-1 rounded-2xl bg-[#FAF7F2] px-3.5 py-2.5 md:col-span-3 md:px-4">
                  <label
                    htmlFor="hero-cat"
                    className="block text-[11px] font-bold text-[#7D7772]"
                  >
                    التصنيف العقاري
                  </label>
                  <select
                    id="hero-cat"
                    name="category_id"
                    defaultValue=""
                    className="mt-0.5 w-full bg-transparent text-xs font-bold text-[#403E3D] focus:outline-none sm:text-sm"
                  >
                    <option value="">كل التصنيفات</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name_ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2 flex items-stretch md:col-span-2">
                  <button
                    type="submit"
                    className="w-full cursor-pointer rounded-full bg-[#9F7753] px-6 py-3.5 text-xs font-extrabold tracking-wide text-white shadow-md transition-all duration-300 hover:bg-[#8A6346] hover:shadow-lg active:scale-[0.98] md:py-4"
                  >
                    ابحث الآن
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Container>
      </section>

      {/* Curated Living Luxury Properties Showcase */}
      <section className="section-contain">
        <Container>
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-block rounded-full bg-[#F3EAD8] px-3.5 py-1 text-xs font-bold text-[#8A6346]">
                مختارات ريزيدنزا المعتمدة
              </span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#403E3D] sm:text-4xl">
                أحدث العقارات المعتمدة في سوهاج
              </h2>
            </div>

            <Link
              href="/properties"
              className="rounded-full bg-[#403E3D] px-6 py-3 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#2F2D2C] active:scale-[0.98]"
            >
              تصفح جميع العقارات ({propertiesResult.meta.total}) &#8592;
            </Link>
          </div>

          <div className="mt-6 sm:mt-10">
            {propertiesResult.items.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-8">
                {propertiesResult.items.map((property, idx) => (
                  <PropertyCard key={property.id} property={property} index={idx} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="لا توجد وحدات منشورة في السجل حالياً"
                description="تخضع الدفعة الحالية من عقارات محافظة سوهاج لمراجعة البيانات والاعتماد. يمكنك إدراج وحدتك الآن."
                actionLabel="أضف عقارك للمراجعة"
                actionHref="/register"
              />
            )}
          </div>

          <div className="mt-10">
            <BuyerRequestBanner />
          </div>
        </Container>
      </section>

      {/* Featured Developers & Real Estate Agencies Showcase */}
      <section className="section-contain">
        <Container>
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-block rounded-full bg-[#F3EAD8] px-3.5 py-1 text-xs font-bold text-[#9F7753]">
                المطورون والوكالات العقارية
              </span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#403E3D] sm:text-4xl">
                شركاء التطوير العقاري والمكاتب المعتمدة
              </h2>
            </div>

            <Link
              href="/companies"
              className="rounded-full bg-[#403E3D] px-6 py-3 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#9F7753] active:scale-[0.98]"
            >
              عرض كل الشركات &#8592;
            </Link>
          </div>

          <div className="mt-6 sm:mt-10">
            {companies.length > 0 ? (
              <div className="mobile-scroll-fade">
                <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:pb-0 lg:grid-cols-3">
                  {companies.map((company, idx) => {
                  const coverSrc = company.cover_path
                    ? `${BACKEND_URL}/storage/${company.cover_path.replace(/^\/+/, '')}`
                    : company.cover_url || null;
                  const logoSrc = company.logo_path
                    ? `${BACKEND_URL}/storage/${company.logo_path.replace(/^\/+/, '')}`
                    : company.logo_url || null;
                  const accent =
                    company.accent_color && /^#[0-9A-Fa-f]{6}$/.test(company.accent_color)
                      ? company.accent_color
                      : '#9F7753';
                  const propertiesCount = company.properties_count ?? 0;
                  const projectsCount = company.projects_count ?? company.projects?.length ?? 0;

                  return (
                    <ScrollReveal key={company.id} delayMs={Math.min(idx, 5) * 60} className="min-w-[270px] snap-start md:min-w-0">
                    <Link
                      href={`/companies/${company.slug}`}
                      className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-ambient transition-transform duration-300 hover:-translate-y-1 hover:shadow-ambient-lg"
                    >
                      <div
                        className="relative h-28 w-full overflow-hidden"
                        style={{
                          background: `linear-gradient(135deg, #403E3D 0%, #2F2D2C 55%, ${accent} 100%)`,
                        }}
                      >
                        {coverSrc && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={coverSrc}
                            alt={`غلاف ${company.name}`}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#403E3D]/65 via-transparent to-transparent" />
                        {company.is_verified && (
                          <span className="absolute top-3 start-3 inline-flex items-center gap-1 rounded-full bg-[#E8F6EF]/95 px-2.5 py-1 text-[11px] font-bold text-[#136F48]">
                            <span>✔</span>
                            <span>شريك معتمد</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col px-5 pb-5">
                        <div className="-mt-8 mb-3 flex items-end justify-between gap-2">
                          <div className="relative z-10 flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-[#FAF7F2] shadow-sm">
                            {logoSrc ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={logoSrc}
                                alt={company.name}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="text-xl font-extrabold text-[#9F7753]">
                                {company.name.slice(0, 1)}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 pt-8 tabular-nums-west">
                            <span className="rounded-full bg-[#F3EAD8] px-2.5 py-1 text-[11px] font-bold text-[#403E3D]">
                              {projectsCount} مشاريع
                            </span>
                            <span className="rounded-full bg-[#FAF7F2] px-2.5 py-1 text-[11px] font-bold text-[#9F7753]">
                              {propertiesCount} عقار
                            </span>
                          </div>
                        </div>

                        <h3 className="text-base font-extrabold text-[#403E3D] transition group-hover:text-[#9F7753]">
                          {company.name}
                        </h3>

                        {company.address && (
                          <p className="mt-1 flex items-center gap-1 text-xs font-bold text-[#9F7753]">
                            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{company.address}</span>
                          </p>
                        )}

                        {company.bio && (
                          <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-[#5C5855]">
                            {company.bio}
                          </p>
                        )}

                        <div className="mt-4 flex items-center justify-between border-t border-[#403E3D]/10 pt-3 text-xs font-bold text-[#9F7753] group-hover:text-[#403E3D]">
                          <span>زيارة صفحة الشركة</span>
                          <span aria-hidden="true">&#8592;</span>
                        </div>
                      </div>
                    </Link>
                    </ScrollReveal>
                  );
                })}
                </div>
              </div>
            ) : (
              <div className="rounded-3xl bg-white p-10 text-center shadow-ambient">
                <p className="text-sm font-bold text-[#403E3D]">
                  استكشف المطورين العقاريين والمكاتب المعتمدة قريباً على ريزيدنزا.
                </p>
                <Link
                  href="/pricing#company-register"
                  className="mt-4 inline-block rounded-full bg-[#B08D57] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#8A6346]"
                >
                  سجّل صفحتك العقارية الآن
                </Link>
              </div>
            )}
          </div>
        </Container>
      </section>

      {/* Interactive Luxury Sohag Real Estate Map Showcase */}
      <section className="section-contain">
        <Container>
          <div className="rounded-3xl border border-[#CEB38F]/40 bg-white p-6 shadow-ambient sm:p-10">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="inline-block rounded-full bg-[#F3EAD8] px-3.5 py-1 text-xs font-bold text-[#9F7753]">
                  خريطة ريزيدنزا التفاعلية
                </span>
                <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#403E3D] sm:text-4xl">
                  استكشف خريطة عقارات سوهاج
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-[#5C5855]">
                  تصفح العقارات والمشروعات المعتمدة مباشرة على خريطة محافظة سوهاج حسب المنطقة والسعر.
                </p>
              </div>

              <Link
                href="/properties"
                className="rounded-full bg-[#403E3D] px-6 py-3 text-xs font-bold text-[#FAF7F2] shadow-sm transition hover:bg-[#9F7753]"
              >
                تصفح كل الإعلانات &#8592;
              </Link>
            </div>

            <div className="mt-8">
              <SohagLuxuryMap mode="showcase" heightClassName="h-[460px]" />
            </div>
          </div>
        </Container>
      </section>

      {/* Living Sohag Destination Photo Cards (Rounded-3xl) */}
      <section className="section-contain">
        <Container>
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-block rounded-full bg-[#F3EAD8] px-3.5 py-1 text-xs font-bold text-[#8A6346]">
                وجهات السكن والاستثمار
              </span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#2B2B2B] sm:text-4xl">
                استكشف أبرز مدن وأحياء محافظة سوهاج
              </h2>
            </div>
            <Link
              href="/locations"
              className="rounded-full bg-white px-5 py-2.5 text-xs font-bold text-[#2B2B2B] shadow-ambient transition hover:bg-[#2B2B2B] hover:text-white"
            >
              الدليل الجغرافي الكامل (38 منطقة) &#8592;
            </Link>
          </div>

          <div className="mobile-scroll-fade mt-6 sm:mt-10">
            <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:pb-0 lg:grid-cols-4">
              {primaryLocations.map((loc, idx) => {
                const photoUrl =
                  DESTINATION_IMAGES[idx % DESTINATION_IMAGES.length];
                return (
                  <ScrollReveal
                    key={loc.id}
                    delayMs={Math.min(idx, 5) * 60}
                    className="min-w-[220px] snap-start md:min-w-0"
                  >
                    <Link
                      href={`/properties?location_id=${loc.id}`}
                      className="bg-nile-luxury property-card group relative flex aspect-4/5 flex-col justify-between overflow-hidden rounded-3xl p-5 text-white shadow-ambient transition-transform duration-300 ease-out hover:-translate-y-1.5 sm:p-6"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photoUrl}
                        alt={loc.name_ar}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                      <div className="bg-destination-scrim absolute inset-0" />

                      <div className="relative z-10 flex items-center justify-between">
                        <span className="rounded-full bg-[#2B2B2B]/88 px-3 py-1 text-[11px] font-bold text-white tabular-nums-west">
                          {loc.children && loc.children.length > 0
                            ? `${loc.children.length} أحياء ومناطق`
                            : 'وجهة معتمدة'}
                        </span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-xs font-bold text-[#2B2B2B] transition-transform duration-300 group-hover:scale-110">
                          &#8592;
                        </span>
                      </div>

                      <div className="relative z-10">
                        <p className="text-[11px] font-bold text-[#CEB38F]">
                          {getDestinationSubtitle(loc.name_ar)}
                        </p>
                        <h3 className="mt-1 text-2xl font-extrabold text-white">
                          {loc.name_ar}
                        </h3>
                        <p className="mt-1.5 text-xs text-white/80">
                          تصفح العقارات المعتمدة في {loc.name_ar}
                        </p>
                      </div>
                    </Link>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </Container>
      </section>

      {/* Warm Sand Surface: Balanced 4-Column Architectural Categories */}
      <section className="section-contain bg-[#F3EAD8]/75 py-10 sm:py-16 lg:py-20">
        <Container>
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-block rounded-full bg-white px-3.5 py-1 text-xs font-bold text-[#8A6346] shadow-2xs">
                التصنيفات العقارية
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#2B2B2B] sm:text-3xl lg:text-4xl">
                اختر نوع العقار المناسب لاحتياجك
              </h2>
            </div>
            <Link
              href="/categories"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2B2B] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#403E3D]"
            >
              <span>عرض جميع التصنيفات</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 sm:mt-10 md:grid-cols-3 lg:grid-cols-4">
            {categories.slice(0, 7).map((category, idx) => {
              const { Icon, description } = getCategoryVisualMeta(category);
              const count =
                typeof category.properties_count === 'number' &&
                category.properties_count > 0
                  ? category.properties_count
                  : null;

              return (
                <ScrollReveal key={category.id} delayMs={Math.min(idx, 6) * 50}>
                  <Link
                    href={`/properties?category_id=${category.id}`}
                    className="group flex h-full flex-col justify-between rounded-2xl border border-[#EFE7DA] bg-white p-4 shadow-ambient transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#B08D57] sm:p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EFE7DA]/70 text-[#B08D57] transition-colors group-hover:bg-[#B08D57] group-hover:text-white">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>

                        {count !== null ? (
                          <span className="rounded-full bg-[#FAF7F2] px-2.5 py-1 text-[11px] font-bold text-[#8A6346] tabular-nums-west">
                            {count} عقار
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#FAF7F2] px-2.5 py-1 text-[10px] font-bold text-[#7D7772]">
                            {PROPERTY_TYPE_LABELS[category.property_type]}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-4 text-base font-extrabold text-[#2B2B2B] transition-colors group-hover:text-[#B08D57] sm:text-lg">
                        {category.name_ar}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#5C5855]">
                        {description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#FAF7F2] pt-3 text-[11px] font-bold text-[#9F7753]">
                      <span>تصفح الوحدات</span>
                      <ArrowLeft
                        className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                </ScrollReveal>
              );
            })}

            {/* 8th Balanced Dark Luxury CTA Card */}
            <ScrollReveal delayMs={350}>
              <Link
                href="/categories"
                className="group flex h-full flex-col justify-between rounded-2xl border border-[#B08D57]/40 bg-[#1F2421] p-4 text-white shadow-ambient transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#B08D57] sm:p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#B08D57]/20 text-[#B08D57] transition-colors group-hover:bg-[#B08D57] group-hover:text-white">
                      <LayoutGrid className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-[#CEB38F]">
                      دليل كامل
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-extrabold text-white sm:text-lg">
                    استكشف جميع التصنيفات
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#D5CFC4]">
                    تصفح كافة الفئات والوحدات المتاحة في سوهاج
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] font-extrabold text-[#B08D57]">
                  <span>عرض الكل</span>
                  <ArrowLeft
                    className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            </ScrollReveal>
          </div>
        </Container>
      </section>

      {/* Editorial Story Strip: 3 Living Luxury Pillars */}
      <section className="section-contain">
        <Container>
          <ScrollReveal>
            <div className="bg-nile-luxury rounded-3xl p-8 text-white shadow-ambient-lg sm:p-12 lg:p-16">
              <div className="max-w-2xl">
                <span className="inline-block rounded-full bg-[#B08D57]/20 px-4 py-1 text-xs font-bold text-[#CEB38F]">
                  لماذا ريزيدنزا سوهاج؟
                </span>
                <h2 className="mt-4 text-3xl font-extrabold leading-tight text-white sm:text-4xl">
                  بيانات مراجَعة وأسعار واضحة قبل التواصل
                </h2>
              </div>

              <div className="no-scrollbar mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:mt-10 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:pb-0">
                <div className="min-w-[270px] snap-start rounded-2xl border border-white/10 bg-white/[0.06] p-5 transition-colors hover:border-[#B08D57]/40 sm:p-6 lg:min-w-0">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#B08D57] text-sm font-extrabold text-white">
                    01
                  </span>
                  <h3 className="mt-5 text-xl font-bold text-white">
                    معتمد للنشر، تمت مراجعة البيانات
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-white/80">
                    يخضع كل إعلان جديد أو تعديل جوهري لمراجعة دقيقة من فريق المنصة للتأكد من اكتمال البيانات والصور قبل ظهوره للجمهور.
                  </p>
                </div>

                <div className="min-w-[270px] snap-start rounded-2xl border border-white/10 bg-white/[0.06] p-5 transition-colors hover:border-[#B08D57]/40 sm:p-6 lg:min-w-0">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#B08D57] text-sm font-extrabold text-white">
                    02
                  </span>
                  <h3 className="mt-5 text-xl font-bold text-white">
                    شفافية الكاش والتقسيط
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-white/80">
                    فصل واضح وصريح بين سعر الكاش الفوري وإجمالي سعر التقسيط مع بيان قيمة المقدم (أو بدون مقدم 0 ج.م) ومدة السداد بالأشهر.
                  </p>
                </div>

                <div className="min-w-[270px] snap-start rounded-2xl border border-white/10 bg-white/[0.06] p-5 transition-colors hover:border-[#B08D57]/40 sm:p-6 lg:min-w-0">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#B08D57] text-sm font-extrabold text-white">
                    03
                  </span>
                  <h3 className="mt-5 text-xl font-bold text-white">
                    تواصل مباشر بدون عمولات خفية
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-white/80">
                    تعرّف على صفة المعلن بوضوح (مالك عقار، وسيط معتمد، أو شركة تطوير) وتواصل معه مباشرة عبر الهاتف أو واتساب بكود مرجعي موحد.
                  </p>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </Container>
      </section>
    </div>
  );
}
