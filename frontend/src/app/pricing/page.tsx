import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Container } from '@/components/layout/Container';
import { getPublicMonetizationSettings } from '@/lib/api/public';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'الباقات والأسعار — للشركات والملاك الأفراد | ريزيدنزا سوهاج',
  description:
    'تعرف على باقات الشركات والمطورين العقاريين وخيارات النشر للملاك الأفراد (عرض مجاني بالعمولة أو نشر مباشر برسوم رمزية) في منصة ريزيدنزا سوهاج.',
  openGraph: {
    title: 'الباقات والأسعار | ريزيدنزا سوهاج',
    description:
      'باقات مرنة للشركات والمطورين مع عرض الشريك المؤسس المجاني، وخيارات شفافة للملاك الأفراد في سوهاج.',
    type: 'website',
    locale: 'ar_EG',
  },
};

export default async function PricingPage() {
  const settings = await getPublicMonetizationSettings();

  const individual = settings?.individual ?? {
    commission_enabled: true,
    default_commission_rate: 2.0,
    commission_terms_text: '',
    direct_fee_enabled: true,
    direct_listing_fee: 200,
    direct_listing_duration_days: 45,
    vodafone_cash_number: '01557377655',
    instapay_handle: 'residenza@instapay',
  };

  const founding = settings?.founding_partner ?? {
    total_slots: 10,
    used_slots: 0,
    remaining_slots: 10,
    free_days: 60,
  };

  const plans = (settings?.plans ?? []).filter((p) => p.is_active);

  return (
    <div className="bg-[#F8F6F2] text-[#2B2B2B]">
      {/* Hero Header */}
      <section className="relative overflow-hidden bg-[#2B2B2B] py-16 text-[#F8F6F2] sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -end-32 h-96 w-96 rounded-full bg-[#B08D57]/20 blur-3xl"
        />
        <Container className="relative z-10 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#B08D57]/40 bg-[#B08D57]/15 px-4 py-1.5 text-xs font-extrabold text-[#EFE7DA]">
            <span className="h-2 w-2 rounded-full bg-[#B08D57]" />
            شفافية كاملة · بدون رسوم خفية
          </span>

          <h1 className="mt-5 text-3xl font-black text-white sm:text-5xl">
            باقات الشركات والمطورين وخيارات الملاك الأفراد
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#EFE7DA]/85 sm:text-base">
            سواء كنت مطوراً عقارياً تدير عشرات الوحدات أو مالكاً تبيع شقتك أو أرضك في سوهاج، صمّمنا لك نظاماً مرناً يضمن وصولك لأكبر شريحة من المشترين الجادين والمغتربين.
          </p>

          {/* Founding Partner Live Slots Banner */}
          {founding.total_slots > 0 && (
            <div className="mx-auto mt-8 max-w-2xl rounded-3xl border border-[#B08D57]/50 bg-[#B08D57]/15 px-6 py-4 backdrop-blur-sm">
              <p className="text-xs font-extrabold text-[#EFE7DA] sm:text-sm tabular-nums-west">
                🎉 عرض الشريك المؤسس للشركات: اشتراك مجاني لمدة{' '}
                <span className="text-[#B08D57]">{founding.free_days} يوماً</span> — المتبقي الآن{' '}
                <span className="rounded-full bg-[#B08D57] px-2.5 py-0.5 text-white">
                  {founding.remaining_slots} من {founding.total_slots} مقعد
                </span>
              </p>
            </div>
          )}
        </Container>
      </section>

      <Container className="space-y-16 py-14 sm:py-20">
        {/* Section 1: B2B Company Plans */}
        <section className="space-y-8">
          <div className="text-center">
            <span className="text-xs font-extrabold text-[#B08D57]">
              للشركات والمطورين والمكاتب العقارية
            </span>
            <h2 className="mt-2 text-2xl font-black text-[#2B2B2B] sm:text-3xl">
              باقات الشركات الاحترافية (B2B)
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {plans.map((plan) => {
              const isHighlighted = plan.code === 'pro';
              return (
                <div
                  key={plan.code}
                  className={`flex flex-col justify-between rounded-3xl p-7 sm:p-8 ${
                    isHighlighted
                      ? 'border-2 border-[#B08D57] bg-[#2B2B2B] text-[#F8F6F2] shadow-ambient-lg'
                      : 'border border-[#EFE7DA] bg-white text-[#2B2B2B] shadow-ambient'
                  }`}
                >
                  <div>
                    {isHighlighted && (
                      <span className="inline-block rounded-full bg-[#B08D57] px-3.5 py-1 text-[11px] font-extrabold text-white">
                        الأكثر طلباً للشركات
                      </span>
                    )}
                    <h3 className="mt-3 text-xl font-black">{plan.name_ar}</h3>

                    <div className="mt-5 space-y-1 tabular-nums-west">
                      <div className="flex items-baseline gap-2">
                        <span
                          className={`text-3xl font-black ${
                            isHighlighted ? 'text-[#B08D57]' : 'text-[#2B2B2B]'
                          }`}
                        >
                          {plan.monthly_price.toLocaleString('en-US')} ج.م
                        </span>
                        <span
                          className={`text-xs ${
                            isHighlighted ? 'text-[#EFE7DA]/75' : 'text-[#5C5855]'
                          }`}
                        >
                          / شهرياً
                        </span>
                      </div>
                      <p
                        className={`text-xs font-semibold ${
                          isHighlighted ? 'text-[#EFE7DA]/80' : 'text-[#5C5855]'
                        }`}
                      >
                        أو {plan.quarterly_price.toLocaleString('en-US')} ج.م كل 3 شهور
                      </p>
                    </div>

                    <ul className="mt-6 space-y-3 text-xs sm:text-sm">
                      <li className="flex items-center gap-2">
                        <span className="text-[#22C55E]">✓</span>
                        <span>حتى {plan.max_properties} وحدة عقارية نشطة</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="text-[#22C55E]">✓</span>
                        <span>{plan.max_posters_per_month} بوستر تسويقي بباركود QR شهرياً</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className={plan.is_verified_badge ? 'text-[#22C55E]' : 'text-[#9CA3AF]'}>
                          {plan.is_verified_badge ? '✓' : '—'}
                        </span>
                        <span>شارة التوثيق الرسمية (شريك معتمد ✔)</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className={plan.is_featured_on_map ? 'text-[#22C55E]' : 'text-[#9CA3AF]'}>
                          {plan.is_featured_on_map ? '✓' : '—'}
                        </span>
                        <span>أولوية وظهور مميز على خريطة سوهاج</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className={plan.hero_banner_days > 0 ? 'text-[#22C55E]' : 'text-[#9CA3AF]'}>
                          {plan.hero_banner_days > 0 ? '✓' : '—'}
                        </span>
                        <span>
                          {plan.hero_banner_days > 0
                            ? `ظهور في البانر الرئيسي لمدة ${plan.hero_banner_days} يوم`
                            : 'بدون بانر رئيسي'}
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-8">
                    <Link
                      href="/partners"
                      className={`inline-flex min-h-[46px] w-full items-center justify-center rounded-full px-6 py-3 text-xs font-extrabold transition ${
                        isHighlighted
                          ? 'bg-[#B08D57] text-white hover:bg-[#9B7A47]'
                          : 'bg-[#2B2B2B] text-white hover:bg-[#403E3D]'
                      }`}
                    >
                      اشترك أو احجز مقعد الشريك المؤسس
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2: Individual Owners Options */}
        <section className="rounded-3xl bg-[#EFE7DA]/60 p-7 sm:p-12 space-y-8">
          <div className="text-center">
            <span className="text-xs font-extrabold text-[#B08D57]">
              للملاك الأفراد (بيع أو إيجار وحدة شخصية)
            </span>
            <h2 className="mt-2 text-2xl font-black text-[#2B2B2B] sm:text-3xl">
              خياران مرنان لنشر عقارك كفرد
            </h2>
          </div>

          <div className="mx-auto grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
            {individual.commission_enabled && (
              <div className="flex flex-col justify-between rounded-3xl border border-[#B08D57]/40 bg-white p-7 shadow-ambient">
                <div>
                  <span className="rounded-full bg-[#E8F6EF] px-3.5 py-1 text-xs font-extrabold text-[#136F48]">
                    مجاناً عند النشر
                  </span>
                  <h3 className="mt-4 text-xl font-black text-[#2B2B2B]">
                    عرض مجاني بنظام العمولة ({individual.default_commission_rate}%)
                  </h3>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#5C5855]">
                    انشر وحدتك مجاناً تماماً وتتولى إدارة منصة RESIDENZA الرد على الاستفسارات وتصفية المشترين الجادين وتنظيم المعاينات مع الحفاظ الكامل على خصوصية رقمك الشخصي.
                  </p>
                  <ul className="mt-5 space-y-2 text-xs font-semibold text-[#403E3D]">
                    <li>✓ نشر مجاني 100% بدون أي رسوم مقدمة</li>
                    <li>✓ إخفاء رقمك الشخصي ومنع الإزعاج والوسطاء</li>
                    <li>✓ عمولة {individual.default_commission_rate}% فقط عند إتمام البيع بنجاح</li>
                  </ul>
                </div>

                <Link
                  href="/portal/properties/new"
                  className="mt-7 inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#B08D57] px-6 py-3 text-xs font-extrabold text-white transition hover:bg-[#9B7A47]"
                >
                  اعرض عقارك مجاناً بالعمولة
                </Link>
              </div>
            )}

            {individual.direct_fee_enabled && (
              <div className="flex flex-col justify-between rounded-3xl border border-[#EFE7DA] bg-white p-7 shadow-ambient">
                <div>
                  <span className="rounded-full bg-[#EFE7DA] px-3.5 py-1 text-xs font-extrabold text-[#2B2B2B]">
                    بدون أي عمولة بيع
                  </span>
                  <h3 className="mt-4 text-xl font-black text-[#2B2B2B] tabular-nums-west">
                    عرض مباشر برقمك الشخصي ({individual.direct_listing_fee} ج.م)
                  </h3>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#5C5855] tabular-nums-west">
                    يظهر رقم هاتفك وواتسابك مباشرة للمشترين لمدة {individual.direct_listing_duration_days} يوماً بدون أي عمولة عند البيع، مع الدفع السريع عبر فودافون كاش أو InstaPay.
                  </p>
                  <ul className="mt-5 space-y-2 text-xs font-semibold text-[#403E3D] tabular-nums-west">
                    <li>✓ تواصل مباشر 100% مع المشترين برقمك الشخصي</li>
                    <li>✓ 0% عمولة بيع أو وساطة</li>
                    <li>✓ ظهور نشط لمدة {individual.direct_listing_duration_days} يوماً على الموقع والخريطة</li>
                  </ul>
                </div>

                <Link
                  href="/portal/properties/new"
                  className="mt-7 inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#2B2B2B] px-6 py-3 text-xs font-extrabold text-white transition hover:bg-[#403E3D]"
                >
                  انشر برقمك المباشر الآن
                </Link>
              </div>
            )}
          </div>
        </section>
      </Container>
    </div>
  );
}
