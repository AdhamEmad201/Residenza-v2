'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Container } from '@/components/layout/Container';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { getPublicLocations, submitBuyerRequest } from '@/lib/api/public';
import { ApiError } from '@/lib/api/client';
import type { Location } from '@/types/api';

const FALLBACK_SOHAG_AREAS = [
  'حي الشرق (مدينة سوهاج)',
  'حي الغرب (مدينة سوهاج)',
  'مدينة ناصر',
  'حي راشد',
  'حي الكوثر',
  'مدينة سوهاج الجديدة (الكوامل)',
  'الكوامل بحري',
  'أخميم',
  'أخميم الجديدة',
  'نيدة',
  'الحواويش',
  'المنشاة',
  'أولاد سلامة',
  'الرويهب',
  'طهطا',
  'شطورة',
  'ساحل طهطا',
  'جرجا',
  'العوامر بحري',
  'بيت داود',
  'البلينا',
  'عرابة أبيدوس',
  'برديس',
  'المراغة',
  'بناويط',
  'شندويل البلد',
  'طما',
  'مشطا',
  'الرياينة المعلق',
  'جهينة',
  'جهينة الشرقية',
  'ساقلتة',
  'الجلاوية',
  'دار السلام',
  'أولاد يحيى',
  'العسيرات',
  'أولاد حمزة',
  'الجزيرة الوسطى',
];

const UNITS_COUNT_OPTIONS = [
  { value: '1 - 5 وحدات', label: '1 - 5 وحدات' },
  { value: '6 - 15 وحدة', label: '6 - 15 وحدة' },
  { value: '16 - 50 وحدة', label: '16 - 50 وحدة' },
  { value: 'أكثر من 50 وحدة / مشروع كامل', label: 'أكثر من 50 وحدة / مشروع كامل' },
];

const VALUE_PILLARS = [
  {
    icon: '🗺️',
    badge: 'رؤية مكانية فورية',
    title: 'خريطة سوهاج التفاعلية',
    description:
      'تظهر مشاريعك ووحداتك بدبابيس أسعار احترافية على خريطة الأقمار الصناعية والشوارع لسوهاج الجديدة والكوامل وحي الشرق وجميع مراكز المحافظة.',
  },
  {
    icon: '📲',
    badge: 'جاهز للسوشيال ميديا',
    title: 'بوسترات تسويقية بباركود جاهز',
    description:
      'ولّد بوسترات فاخرة (ستوري انستجرام وبوست فيسبوك) بضغطة زر واحدة متضمنة السعر ونظام السداد وباركود QR ينقل العميل مباشرة لصفحة وحدتك.',
  },
  {
    icon: '✈️',
    badge: 'عملاء ذوو قدرة شرائية عالية',
    title: 'الوصول للمغتربين في الخليج',
    description:
      'منصة رقمية موثوقة ومرتبة تُمكّن أبناء سوهاج في السعودية والإمارات والكويت من معاينة الأسعار وخطط التقسيط والموقع بدقة والتواصل معك مباشرة.',
  },
  {
    icon: '🏢',
    badge: 'هوية مؤسسية متكاملة',
    title: 'صفحة رسمية موثقة باسم شركتك',
    description:
      'احصل على متجر عقاري مستقل بشعارك وألوانك ومشروعاتك وشارة التوثيق المعتمدة (✔) لتعزيز ثقة المشترين وتمييز علامتك التجارية.',
  },
];

const PRICING_TIERS = [
  {
    id: 'founder',
    badge: 'عرض الإطلاق الحصري',
    title: 'باقة الشريك المؤسس — مجاناً لأول 10 شركات',
    priceLabel: '0 ج.م',
    priceSub: 'مجاناً لفترة الإطلاق للشركات المؤسسة',
    highlighted: true,
    features: [
      'إدراج حتى 15 وحدة عقارية (بيع أو إيجار)',
      'ظهور فوري على خريطة سوهاج التفاعلية بدبابيس الأسعار',
      'توليد بوسترات تسويقية بباركود QR تلقائياً',
      'شارة توثيق رسمية (شريك معتمد ✔) على جميع وحداتك',
      'صفحة شركة مخصصة برابط مباشر ومشاريعك العقارية',
    ],
    ctaLabel: 'احجز مقعد الشريك المؤسس',
  },
  {
    id: 'growth',
    badge: 'للمطورين والمكاتب الكبرى',
    title: 'باقة النمو الاحترافية',
    priceLabel: 'باقة مخصصة',
    priceSub: 'تسعير مرن حسب حجم المحفظة والمشاريع',
    highlighted: false,
    features: [
      'إدراج عدد غير محدود من الوحدات والمشروعات',
      'أولوية ظهور في الصفحة الرئيسية ونتائج البحث والخريطة',
      'تقارير تفصيلية للمشاهدات ونقرات واتساب والاتصالات',
      'استقبال طلبات المشترين الجادين الموجهة لمنطقتك',
      'دعم مخصص ومساعدة في تجهيز ورفع الوحدات',
    ],
    ctaLabel: 'اطلب تفعيل باقة النمو',
  },
];

function extractAreaNames(locations: Location[]): string[] {
  const names: string[] = [];
  const seen = new Set<string>();

  const walk = (nodes: Location[]) => {
    for (const loc of nodes) {
      if (loc.type !== 'governorate' && loc.name_ar && !seen.has(loc.name_ar)) {
        seen.add(loc.name_ar);
        names.push(loc.name_ar);
      }
      if (loc.children && loc.children.length > 0) {
        walk(loc.children);
      }
    }
  };

  walk(locations);
  return names;
}

export function PartnersLandingClient() {
  const [areas, setAreas] = useState<string[]>(FALLBACK_SOHAG_AREAS);
  const [selectedPlan, setSelectedPlan] = useState<string>('باقة الشريك المؤسس — مجاناً لأول 10 شركات');

  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [primaryArea, setPrimaryArea] = useState(FALLBACK_SOHAG_AREAS[5]); // سوهاج الجديدة (الكوامل)
  const [unitsCount, setUnitsCount] = useState(UNITS_COUNT_OPTIONS[1].value);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    companyName?: string;
    contactName?: string;
    phone?: string;
  }>({});

  useEffect(() => {
    let active = true;
    getPublicLocations()
      .then((tree) => {
        if (!active) return;
        const extracted = extractAreaNames(tree);
        if (extracted.length > 0) {
          setAreas(extracted);
          if (!extracted.includes(primaryArea)) {
            setPrimaryArea(extracted[0]);
          }
        }
      })
      .catch(() => {
        // Fallback areas already populated
      });
    return () => {
      active = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const scrollToForm = (planTitle?: string) => {
    if (planTitle) {
      setSelectedPlan(planTitle);
    }
    const el = document.getElementById('partner-onboarding-form');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const nextErrors: { companyName?: string; contactName?: string; phone?: string } = {};

    if (!companyName.trim()) {
      nextErrors.companyName = 'يرجى إدخال اسم الشركة أو المكتب العقاري.';
    }
    if (!contactName.trim()) {
      nextErrors.contactName = 'يرجى إدخال اسم المسؤول للتواصل.';
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      nextErrors.phone = 'يرجى إدخال رقم هاتف أو واتساب مصري صحيح (11 رقم).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setErrorMsg('يرجى استكمال الحقول المطلوبة أدناه.');
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const notes = [
        `[طلب انضمام شريك عقاري B2B]`,
        `اسم الشركة / المكتب: ${companyName.trim()}`,
        `الباقة المختارة: ${selectedPlan}`,
        `المنطقة الرئيسية: ${primaryArea}`,
        `عدد الوحدات التقريبي: ${unitsCount}`,
      ].join('\n');

      await submitBuyerRequest({
        name: `${contactName.trim()} — ${companyName.trim()}`,
        phone: phone.trim(),
        property_type: `طلب شراكة B2B (${unitsCount})`,
        area: primaryArea,
        budget_max: null,
        notes,
      });

      setSubmitted(true);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'تعذر إرسال الطلب حالياً. يمكنك التواصل معنا مباشرة عبر واتساب بالأسفل.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const waFallbackText = encodeURIComponent(
    `مرحباً فريق ريزيدنزا، أرغب في تسجيل شركتنا كشريك عقاري:\n- اسم الشركة: ${companyName || '...'}\n- المسؤول: ${contactName || '...'}\n- المنطقة: ${primaryArea}\n- عدد الوحدات: ${unitsCount}\n- الباقة: ${selectedPlan}`
  );
  const waFallbackHref = `https://wa.me/201557377655?text=${waFallbackText}`;

  return (
    <div className="bg-[#F8F6F2] text-[#2B2B2B]">
      {/* Hero Section */}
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
              <button
                type="button"
                onClick={() => scrollToForm('باقة الشريك المؤسس — مجاناً لأول 10 شركات')}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-full bg-[#B08D57] px-8 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:bg-[#9B7A47] active:scale-[0.98]"
              >
                سجّل شركتك الآن مجاناً
              </button>
              <Link
                href="/companies"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/25 bg-white/5 px-7 py-3.5 text-sm font-bold text-[#F8F6F2] transition hover:bg-white/15"
              >
                تصفح صفحات الشركاء المعتمدين
              </Link>
            </div>

            {/* Trust Highlights */}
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

      {/* 4 Key Value Pillars */}
      <section className="py-16 sm:py-20">
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-extrabold text-[#B08D57]">
              لماذا يختار المطورون ريزيدنزا؟
            </span>
            <h2 className="mt-2 text-2xl font-black text-[#2B2B2B] sm:text-3xl">
              أدوات تسويق عقاري حديثة صُممت خصيصاً لسوق سوهاج
            </h2>
            <p className="mt-3 text-sm text-[#5C5855]">
              كل ما تحتاجه لعرض محفظتك العقارية بمستوى يليق بعملائك المحليين والمغتربين.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {VALUE_PILLARS.map((pillar) => (
              <article
                key={pillar.title}
                className="flex flex-col rounded-3xl border border-[#EFE7DA] bg-white p-6 shadow-ambient transition-transform duration-200 hover:-translate-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFE7DA]/70 text-2xl"
                    aria-hidden="true"
                  >
                    {pillar.icon}
                  </span>
                  <span className="rounded-full bg-[#F8F6F2] px-3 py-1 text-[11px] font-bold text-[#B08D57]">
                    {pillar.badge}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-extrabold text-[#2B2B2B]">
                  {pillar.title}
                </h3>
                <p className="mt-2.5 text-xs leading-relaxed text-[#5C5855]">
                  {pillar.description}
                </p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* Launch Pricing Tiers */}
      <section className="bg-[#EFE7DA]/55 py-16 sm:py-20">
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-extrabold text-[#B08D57]">
              باقات الشراكة والإطلاق
            </span>
            <h2 className="mt-2 text-2xl font-black text-[#2B2B2B] sm:text-3xl">
              ابدأ مجاناً كشريك مؤسس أو انطلق بباقة النمو
            </h2>
            <p className="mt-3 text-sm text-[#5C5855]">
              بدون أي عمولات خفية — كل عميل يتواصل معك مباشرة عبر رقم هاتفك وواتساب شركتك.
            </p>
          </div>

          <div className="mx-auto mt-12 grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-2">
            {PRICING_TIERS.map((tier) => (
              <div
                key={tier.id}
                className={`relative flex flex-col justify-between rounded-3xl p-7 sm:p-9 ${
                  tier.highlighted
                    ? 'border-2 border-[#B08D57] bg-[#2B2B2B] text-[#F8F6F2] shadow-ambient-lg'
                    : 'border border-[#EFE7DA] bg-white text-[#2B2B2B] shadow-ambient'
                }`}
              >
                <div>
                  <span
                    className={`inline-block rounded-full px-3.5 py-1 text-xs font-extrabold ${
                      tier.highlighted
                        ? 'bg-[#B08D57] text-white'
                        : 'bg-[#EFE7DA] text-[#2B2B2B]'
                    }`}
                  >
                    {tier.badge}
                  </span>

                  <h3 className="mt-4 text-xl font-black sm:text-2xl">
                    {tier.title}
                  </h3>

                  <div className="mt-4 flex items-baseline gap-2">
                    <span
                      className={`text-3xl font-black tabular-nums-west ${
                        tier.highlighted ? 'text-[#B08D57]' : 'text-[#2B2B2B]'
                      }`}
                    >
                      {tier.priceLabel}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        tier.highlighted ? 'text-[#EFE7DA]/75' : 'text-[#5C5855]'
                      }`}
                    >
                      {tier.priceSub}
                    </span>
                  </div>

                  <ul className="mt-6 space-y-3 text-sm">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <span
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#136F48]/15 text-xs font-black text-[#22C55E]"
                          aria-hidden="true"
                        >
                          ✓
                        </span>
                        <span
                          className={
                            tier.highlighted ? 'text-[#EFE7DA]/90' : 'text-[#403E3D]'
                          }
                        >
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <button
                    type="button"
                    onClick={() => scrollToForm(tier.title)}
                    className={`w-full min-h-[48px] cursor-pointer rounded-full px-6 py-3.5 text-sm font-extrabold transition active:scale-[0.98] ${
                      tier.highlighted
                        ? 'bg-[#B08D57] text-white hover:bg-[#9B7A47]'
                        : 'bg-[#2B2B2B] text-white hover:bg-[#403E3D]'
                    }`}
                  >
                    {tier.ctaLabel}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Inline Quick-Onboarding Form */}
      <section id="partner-onboarding-form" className="scroll-mt-24 py-16 sm:py-24">
        <Container>
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Right Info Panel */}
            <div className="flex flex-col justify-between rounded-3xl bg-[#2B2B2B] p-7 text-[#F8F6F2] sm:p-9 lg:col-span-5">
              <div>
                <span className="text-xs font-extrabold text-[#B08D57]">
                  تفعيل سريع خلال 24 ساعة
                </span>
                <h2 className="mt-2 text-2xl font-black text-white">
                  سجّل شركتك أو مكتبك العقاري الآن
                </h2>
                <p className="mt-3 text-xs leading-relaxed text-[#EFE7DA]/80">
                  املأ البيانات الأساسية وسيتواصل معك فريق تطوير الأعمال في ريزيدنزا لتفعيل صفحة شركتك الموثقة ومساعدتك في إدراج أولى وحداتك على الخريطة.
                </p>

                <div className="mt-6 rounded-2xl border border-[#B08D57]/35 bg-white/[0.04] p-4">
                  <div className="text-[11px] font-bold text-[#B08D57]">الباقة المختارة</div>
                  <div className="mt-1 text-sm font-extrabold text-white">{selectedPlan}</div>
                </div>
              </div>

              <div className="mt-8 space-y-3 border-t border-white/10 pt-6">
                <p className="text-xs font-semibold text-[#EFE7DA]/80">
                  تفضّل التحدث معنا مباشرة الآن؟
                </p>
                <a
                  href={waFallbackHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#136F48] px-5 py-3 text-xs font-extrabold text-white transition hover:bg-[#0F5A3A]"
                >
                  <span>تواصل فوري عبر واتساب (01557377655)</span>
                </a>
              </div>
            </div>

            {/* Form Card */}
            <div className="rounded-3xl border border-[#EFE7DA] bg-white p-7 shadow-ambient-lg sm:p-9 lg:col-span-7">
              {submitted ? (
                <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E8F6EF] text-3xl text-[#136F48]">
                    ✓
                  </div>
                  <h3 className="mt-5 text-2xl font-black text-[#2B2B2B]">
                    تم استلام طلب الشراكة بنجاح!
                  </h3>
                  <p className="mt-3 max-w-md text-sm leading-relaxed text-[#5C5855]">
                    شكراً لثقتك في ريزيدنزا يا <strong className="text-[#2B2B2B]">{contactName}</strong>. سيتواصل معك فريقنا خلال ساعات لتفعيل حساب{' '}
                    <strong className="text-[#B08D57]">{companyName}</strong> ومساعدتك في نشر وحداتك.
                  </p>
                  <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                    <a
                      href={waFallbackHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#136F48] px-6 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#0F5A3A]"
                    >
                      تأكيد سريع عبر واتساب
                    </a>
                    <Link
                      href="/register"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#2B2B2B]/20 bg-[#F8F6F2] px-6 py-2.5 text-xs font-extrabold text-[#2B2B2B] transition hover:bg-[#EFE7DA]"
                    >
                      إنشاء حساب الشركة مباشرة
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                  <div>
                    <h3 className="text-xl font-extrabold text-[#2B2B2B]">
                      بيانات الانضمام السريع
                    </h3>
                    <p className="mt-1 text-xs text-[#5C5855]">
                      لا يستغرق الأمر أكثر من دقيقة واحدة.
                    </p>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700"
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="اسم الشركة أو المكتب العقاري *"
                      placeholder="مثال: شركة النيل للتطوير العقاري"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      error={fieldErrors.companyName}
                      required
                    />
                    <Input
                      label="اسم المسؤول / جهة التواصل *"
                      placeholder="الاسم الثنائي أو الثلاثي"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      error={fieldErrors.contactName}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="رقم الهاتف / واتساب *"
                      type="tel"
                      dir="ltr"
                      placeholder="010XXXXXXXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      error={fieldErrors.phone}
                      required
                    />
                    <Select
                      label="المنطقة الرئيسية للعمل *"
                      value={primaryArea}
                      onChange={(e) => setPrimaryArea(e.target.value)}
                    >
                      {areas.map((areaName) => (
                        <option key={areaName} value={areaName}>
                          {areaName}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Select
                      label="عدد الوحدات التقريبي *"
                      value={unitsCount}
                      onChange={(e) => setUnitsCount(e.target.value)}
                    >
                      {UNITS_COUNT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>

                    <Select
                      label="الباقة المطلوبة"
                      value={selectedPlan}
                      onChange={(e) => setSelectedPlan(e.target.value)}
                    >
                      {PRICING_TIERS.map((tier) => (
                        <option key={tier.id} value={tier.title}>
                          {tier.title}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="min-h-[48px] w-full rounded-full bg-[#B08D57] px-8 py-3 text-sm font-extrabold text-white hover:bg-[#9B7A47] sm:w-auto"
                    >
                      {isSubmitting ? 'جارٍ إرسال الطلب...' : 'إرسال طلب الشراكة'}
                    </Button>

                    <a
                      href={waFallbackHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-center text-xs font-bold text-[#136F48] underline-offset-4 hover:underline"
                    >
                      أو تواصل مباشرة عبر واتساب
                    </a>
                  </div>
                </form>
              )}
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
