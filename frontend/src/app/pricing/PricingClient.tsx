'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Building2, Map, QrCode, Sparkles } from 'lucide-react';
import { Container } from '@/components/layout/Container';
import { ScrollReveal } from '@/components/motion/ScrollReveal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { getPublicLocations, submitBuyerRequest } from '@/lib/api/public';
import { ApiError } from '@/lib/api/client';
import type { Location, MonetizationSettingsData } from '@/types/api';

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

const COMPANY_BENEFITS = [
  {
    Icon: Building2,
    badge: 'هوية مؤسسية موثقة',
    title: 'صفحة شركة رسمية موثقة',
    description:
      'متجر عقاري مستقل بشعارك وألوانك ومشاريعك وشارة التوثيق المعتمدة (✔) لتعزيز ثقة المشترين والمغتربين.',
  },
  {
    Icon: Map,
    badge: 'رؤية مكانية دقيقة',
    title: 'ظهور على خريطة سوهاج التفاعلية',
    description:
      'تظهر مشاريعك ووحداتك بدبابيس أسعار احترافية على خريطة الأقمار الصناعية والشوارع في سوهاج وسوهاج الجديدة.',
  },
  {
    Icon: QrCode,
    badge: 'تسويق بضغطة زر',
    title: 'بوسترات تسويقية بباركود QR',
    description:
      'توليد تلقائي لبوسترات ستوري وفيسبوك فاخرة بباركود QR ينقل العميل مباشرة إلى صفحة وحدتك.',
  },
  {
    Icon: BarChart3,
    badge: 'تحليلات وعملاء جادون',
    title: 'تقارير المشاهدات والعملاء',
    description:
      'متابعة عدد مشاهدات كل وحدة ونقرات الواتساب والاتصال واستقبال استفسارات المشترين الجادين مباشرة.',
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

export interface PricingClientProps {
  settings: MonetizationSettingsData;
}

export function PricingClient({ settings }: PricingClientProps) {
  const { individual, founding_partner: founding } = settings;
  const activePlans = settings.plans.filter((p) => p.is_active);

  const foundingPlanLabel =
    founding.remaining_slots > 0
      ? `عرض الشريك المؤسس (مجاناً ${founding.free_days} يوماً)`
      : activePlans[0]?.name_ar || 'باقة البداية (Starter)';

  const planOptions = [
    ...(founding.total_slots > 0
      ? [`عرض الشريك المؤسس (مجاناً ${founding.free_days} يوماً)`]
      : []),
    ...activePlans.map((p) => p.name_ar),
  ];

  const [areas, setAreas] = useState<string[]>(FALLBACK_SOHAG_AREAS);
  const [selectedPlan, setSelectedPlan] = useState<string>(foundingPlanLabel);

  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [primaryArea, setPrimaryArea] = useState(FALLBACK_SOHAG_AREAS[5]);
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

  const handleSelectPlan = (planName: string) => {
    setSelectedPlan(planName);
    const el = document.getElementById('company-register');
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
        `[طلب انضمام شريك عقاري B2B - صفحة الباقات]`,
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
    `مرحباً فريق ريزيدنزا، أرغب في تسجيل شركتنا:\n- اسم الشركة: ${companyName || '...'}\n- المسؤول: ${contactName || '...'}\n- المنطقة: ${primaryArea}\n- عدد الوحدات: ${unitsCount}\n- الباقة: ${selectedPlan}`
  );
  const waNumber = (individual.vodafone_cash_number || '01557377655')
    .replace(/\D/g, '')
    .replace(/^0/, '20');
  const waFallbackHref = `https://wa.me/${waNumber}?text=${waFallbackText}`;

  return (
    <div className="bg-[#F8F6F2] text-[#2B2B2B]">
      {/* 1. Hero Header */}
      <section className="relative overflow-hidden bg-[#2B2B2B] py-16 text-[#F8F6F2] sm:py-22">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -end-32 h-96 w-96 rounded-full bg-[#B08D57]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -start-32 h-96 w-96 rounded-full bg-[#EFE7DA]/10 blur-3xl"
        />

        <Container className="relative z-10 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#B08D57]/40 bg-[#B08D57]/15 px-4 py-1.5 text-xs font-extrabold text-[#EFE7DA]">
            <span className="h-2 w-2 rounded-full bg-[#B08D57]" />
            للشركات والمطورين والملاك الأفراد · سوهاج وسوهاج الجديدة
          </span>

          <h1 className="mt-5 text-3xl font-black leading-tight text-white sm:text-5xl">
            الباقات والأسعار وانضمام الشركات العقارية
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#EFE7DA]/85 sm:text-base">
            اعرض مشاريعك ووحداتك على خريطة سوهاج التفاعلية ووصل للمغتربين والمشترين الجادين بصفحة شركة موثقة وبوسترات QR جاهزة، أو انشر وحدتك كمالك فرد بشفافية كاملة.
          </p>

          {/* Founding Partner Live Slots Banner */}
          {founding.total_slots > 0 && (
            <div className="mx-auto mt-8 max-w-2xl rounded-3xl border border-[#B08D57]/50 bg-[#B08D57]/15 px-6 py-4">
              <p className="inline-flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold text-[#EFE7DA] sm:text-sm tabular-nums-west">
                <Sparkles className="h-4 w-4 shrink-0 text-[#CEB38F]" aria-hidden="true" />
                <span>
                  عرض الشريك المؤسس للشركات: اشتراك مجاني لمدة{' '}
                  <span className="text-[#CEB38F]">{founding.free_days} يوماً</span> — المتبقي الآن
                </span>
                <span className="rounded-full bg-[#B08D57] px-2.5 py-0.5 text-white">
                  {founding.remaining_slots} من {founding.total_slots} مقعد
                </span>
              </p>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => handleSelectPlan(foundingPlanLabel)}
              className="inline-flex min-h-[46px] cursor-pointer items-center justify-center rounded-full bg-[#B08D57] px-7 py-3 text-xs font-extrabold text-white shadow-md transition hover:bg-[#9B7A47]"
            >
              سجّل شركتك الآن
            </button>
            <a
              href="#individual-options"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-white/25 bg-white/5 px-6 py-3 text-xs font-bold text-[#F8F6F2] transition hover:bg-white/15"
            >
              خيارات الملاك الأفراد
            </a>
          </div>
        </Container>
      </section>

      <Container className="space-y-16 py-14 sm:py-20">
        {/* 2. Company Partner Benefits */}
        <section className="space-y-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-extrabold text-[#B08D57]">
              مزايا الانضمام للمطورين والشركات
            </span>
            <h2 className="mt-2 text-2xl font-black text-[#2B2B2B] sm:text-3xl">
              لماذا تعرض مشاريعك على ريزيدنزا؟
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {COMPANY_BENEFITS.map((benefit, idx) => {
              const Icon = benefit.Icon;
              return (
                <ScrollReveal key={benefit.title} delayMs={idx * 60}>
                  <article className="group flex h-full flex-col rounded-3xl border border-[#EFE7DA] bg-white p-6 shadow-ambient transition-transform duration-200 hover:-translate-y-1 hover:border-[#B08D57]/50">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFE7DA]/70 text-[#B08D57] transition-colors group-hover:bg-[#B08D57] group-hover:text-white"
                        aria-hidden="true"
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="rounded-full bg-[#F8F6F2] px-3 py-1 text-[11px] font-bold text-[#B08D57]">
                        {benefit.badge}
                      </span>
                    </div>
                    <h3 className="mt-5 text-base font-extrabold text-[#2B2B2B]">
                      {benefit.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#5C5855]">
                      {benefit.description}
                    </p>
                  </article>
                </ScrollReveal>
              );
            })}
          </div>
        </section>

        {/* 3. Live Admin-Configured Company Plans */}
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
            {activePlans.map((plan) => {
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
                    <button
                      type="button"
                      onClick={() => handleSelectPlan(plan.name_ar)}
                      className={`inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-full px-6 py-3 text-xs font-extrabold transition active:scale-[0.98] ${
                        isHighlighted
                          ? 'bg-[#B08D57] text-white hover:bg-[#9B7A47]'
                          : 'bg-[#2B2B2B] text-white hover:bg-[#403E3D]'
                      }`}
                    >
                      اختر هذه الباقة وسجّل شركتك ←
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. Integrated Company Registration Form */}
        <section
          id="company-register"
          className="scroll-mt-24 grid grid-cols-1 gap-8 lg:grid-cols-12"
        >
          <div className="flex flex-col justify-between rounded-3xl bg-[#2B2B2B] p-7 text-[#F8F6F2] sm:p-9 lg:col-span-5">
            <div>
              <span className="text-xs font-extrabold text-[#B08D57]">
                تفعيل سريع خلال 24 ساعة
              </span>
              <h2 className="mt-2 text-2xl font-black text-white">
                سجّل شركتك أو مكتبك العقاري الآن
              </h2>
              <p className="mt-3 text-xs leading-relaxed text-[#EFE7DA]/80">
                املأ البيانات الأساسية وسيتواصل معك فريق تطوير الأعمال لتفعيل صفحة شركتك الموثقة والباقة المختارة ومساعدتك في إدراج أولى وحداتك.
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
                <span>تواصل فوري عبر واتساب ({individual.vodafone_cash_number || '01557377655'})</span>
              </a>
            </div>
          </div>

          <div className="rounded-3xl border border-[#EFE7DA] bg-white p-7 shadow-ambient-lg sm:p-9 lg:col-span-7">
            {submitted ? (
              <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E8F6EF] text-3xl text-[#136F48]">
                  ✓
                </div>
                <h3 className="mt-5 text-2xl font-black text-[#2B2B2B]">
                  تم استلام طلب تسجيل الشركة بنجاح!
                </h3>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-[#5C5855]">
                  شكراً لثقتك في ريزيدنزا يا <strong className="text-[#2B2B2B]">{contactName}</strong>. سيتواصل معك فريقنا خلال ساعات لتفعيل حساب{' '}
                  <strong className="text-[#B08D57]">{companyName}</strong> على باقة{' '}
                  <strong>{selectedPlan}</strong>.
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
                    نموذج تسجيل الشركات والمطورين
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
                    {planOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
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
                    {isSubmitting ? 'جارٍ إرسال الطلب...' : 'إرسال طلب تسجيل الشركة'}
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
        </section>

        {/* 5. Individual Owners Options */}
        <section
          id="individual-options"
          className="scroll-mt-24 rounded-3xl bg-[#EFE7DA]/60 p-7 sm:p-12 space-y-8"
        >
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
                  <h3 className="mt-4 text-xl font-black text-[#2B2B2B] tabular-nums-west">
                    عرض مجاني بنظام العمولة ({individual.default_commission_rate}%)
                  </h3>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#5C5855]">
                    انشر وحدتك مجاناً تماماً وتتولى إدارة منصة RESIDENZA الرد على الاستفسارات وتصفية المشترين الجادين وتنظيم المعاينات مع الحفاظ الكامل على خصوصية رقمك الشخصي.
                  </p>
                  <ul className="mt-5 space-y-2 text-xs font-semibold text-[#403E3D] tabular-nums-west">
                    <li>✓ نشر مجاني 100% بدون أي رسوم مقدمة</li>
                    <li>✓ إخفاء رقمك الشخصي ومنع الإزعاج والوسطاء</li>
                    <li>✓ عمولة {individual.default_commission_rate}% فقط عند إتمام البيع بنجاح</li>
                  </ul>
                </div>

                <Link
                  href="/portal/properties/new"
                  className="mt-7 inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#B08D57] px-6 py-3 text-xs font-extrabold text-white transition hover:bg-[#9B7A47]"
                >
                  أضف عقارك مجاناً بالعمولة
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
                  أضف عقارك برقمك المباشر
                </Link>
              </div>
            )}
          </div>
        </section>
      </Container>
    </div>
  );
}
