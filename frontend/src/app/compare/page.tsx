'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Container } from '@/components/layout/Container';
import { MAX_COMPARE_ITEMS, useCompare } from '@/context/CompareContext';
import {
  FINISHING_TYPE_LABELS,
  getPublicProperties,
  getPublicPropertyBySlug,
  RENTAL_PERIOD_LABELS,
  TRANSACTION_LABELS,
} from '@/lib/api/public';
import { formatAreaSqm, formatPriceEgp } from '@/lib/utils/format';
import { buildWhatsappUrl, resolveMediaUrl } from '@/lib/utils/media';
import type { PublicProperty } from '@/types/api';

interface ComputedMetrics {
  price: number | null;
  area: number | null;
  pricePerSqm: number | null;
  paymentMode: 'cash' | 'installments' | 'both' | 'rent';
  paymentModeLabel: string;
  downPayment: number | null;
  yearsLabel: string | null;
  periodicInstallment: number | null;
  frequencyLabel: string;
}

function computePropertyMetrics(property: PublicProperty): ComputedMetrics {
  const isRent = property.transaction_type === 'rent';
  const rawPrice = parseFloat(property.price_egp);
  const price = !Number.isNaN(rawPrice) && rawPrice > 0 ? rawPrice : null;

  const rawArea = parseFloat(property.area_sqm);
  const area = !Number.isNaN(rawArea) && rawArea > 0 ? rawArea : null;
  const pricePerSqm = price && area ? Math.round(price / area) : null;

  let paymentMode: ComputedMetrics['paymentMode'] = 'cash';
  if (isRent) {
    paymentMode = 'rent';
  } else if (
    property.payment_option === 'both' ||
    property.payment_method === 'cash_or_installment'
  ) {
    paymentMode = 'both';
  } else if (
    property.payment_option === 'installments' ||
    property.payment_method === 'installment'
  ) {
    paymentMode = 'installments';
  }

  const paymentModeLabel =
    paymentMode === 'rent'
      ? property.rental_period
        ? `إيجار (${RENTAL_PERIOD_LABELS[property.rental_period]})`
        : 'إيجار'
      : paymentMode === 'both'
        ? 'كاش أو تقسيط'
        : paymentMode === 'installments'
          ? 'تقسيط'
          : 'كاش';

  const supportsInstallments =
    paymentMode === 'installments' || paymentMode === 'both';

  const rawDown =
    property.down_payment_egp !== null && property.down_payment_egp !== undefined
      ? parseFloat(property.down_payment_egp)
      : null;
  const downPayment =
    supportsInstallments && rawDown !== null && !Number.isNaN(rawDown)
      ? rawDown
      : null;

  const rawInstTotal = property.installment_price_egp
    ? parseFloat(property.installment_price_egp)
    : price;
  const instTotal =
    rawInstTotal !== null && !Number.isNaN(rawInstTotal) && rawInstTotal > 0
      ? rawInstTotal
      : null;

  const years =
    property.installment_years && property.installment_years > 0
      ? property.installment_years
      : null;
  const months =
    property.installment_period_months && property.installment_period_months > 0
      ? property.installment_period_months
      : null;

  const yearsLabel = supportsInstallments
    ? years
      ? `${years} سنوات`
      : months
        ? `${months} شهر`
        : null
    : null;

  const freq = property.installment_frequency || 'monthly';
  const periodsPerYear = freq === 'quarterly' ? 4 : freq === 'semi_annual' ? 2 : 12;
  const frequencyLabel =
    freq === 'quarterly' ? 'ربع سنوي' : freq === 'semi_annual' ? 'نصف سنوي' : 'شهرياً';

  const totalPeriods = years
    ? years * periodsPerYear
    : months
      ? Math.max(1, Math.round((months / 12) * periodsPerYear))
      : 0;

  let periodicInstallment: number | null = null;
  if (supportsInstallments && instTotal && totalPeriods > 0) {
    const dp = downPayment && downPayment > 0 ? downPayment : 0;
    const calc = Math.round((instTotal - dp) / totalPeriods);
    if (calc > 0) periodicInstallment = calc;
  }

  return {
    price,
    area,
    pricePerSqm,
    paymentMode,
    paymentModeLabel,
    downPayment,
    yearsLabel,
    periodicInstallment,
    frequencyLabel,
  };
}

function findBestIndex(
  values: Array<number | null>,
  mode: 'min' | 'max'
): number | null {
  const valid = values
    .map((v, idx) => ({ v, idx }))
    .filter((entry): entry is { v: number; idx: number } => entry.v !== null);
  if (valid.length < 2) return null;

  const distinct = new Set(valid.map((x) => x.v));
  if (distinct.size < 2) return null;

  let best = valid[0];
  for (const candidate of valid.slice(1)) {
    if (mode === 'min' ? candidate.v < best.v : candidate.v > best.v) {
      best = candidate;
    }
  }
  return best.idx;
}

function BestValueBadge() {
  return (
    <span className="mt-1 inline-block rounded-full bg-[#E8F6EF] px-2.5 py-0.5 text-[10px] font-extrabold text-[#136F48]">
      الأفضل قيمة
    </span>
  );
}

function ComparePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { items: contextItems, removeFromCompare, clearCompare } = useCompare();

  const idsParam = searchParams.get('ids') || '';
  const requestedKeys = useMemo(() => {
    const fromUrl = idsParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const uniqueUrl = Array.from(new Set(fromUrl)).slice(0, MAX_COMPARE_ITEMS);
    if (uniqueUrl.length > 0) return uniqueUrl;
    return contextItems.map((i) => i.slug).slice(0, MAX_COMPARE_ITEMS);
  }, [idsParam, contextItems]);

  const [properties, setProperties] = useState<PublicProperty[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const keysSignature = requestedKeys.join('|');

  useEffect(() => {
    let active = true;
    async function loadSelected() {
      if (requestedKeys.length === 0) {
        setProperties([]);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        const numericKeys = requestedKeys.filter((k) => /^\d+$/.test(k));
        let numericMap = new Map<string, PublicProperty>();

        if (numericKeys.length > 0) {
          const allRes = await getPublicProperties({ per_page: 100 });
          for (const prop of allRes.items ?? []) {
            numericMap.set(String(prop.id), prop);
          }
        }

        const resolved = await Promise.all(
          requestedKeys.map(async (key) => {
            if (/^\d+$/.test(key)) {
              const matched = numericMap.get(key);
              if (matched) return matched;
              const ctxMatch = contextItems.find((c) => String(c.id) === key);
              if (ctxMatch) return getPublicPropertyBySlug(ctxMatch.slug);
              return null;
            }
            return getPublicPropertyBySlug(key);
          })
        );

        if (!active) return;
        const valid = resolved.filter((p): p is PublicProperty => Boolean(p));
        setProperties(valid);
      } catch {
        if (active) setProperties([]);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadSelected();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keysSignature]);

  const metricsList = useMemo(
    () => properties.map((p) => computePropertyMetrics(p)),
    [properties]
  );

  const sameTxType =
    properties.length >= 2 &&
    properties.every((p) => p.transaction_type === properties[0].transaction_type);

  const bestTotalPriceIdx = sameTxType
    ? findBestIndex(
        metricsList.map((m) => m.price),
        'min'
      )
    : null;
  const bestPricePerSqmIdx = sameTxType
    ? findBestIndex(
        metricsList.map((m) => m.pricePerSqm),
        'min'
      )
    : null;
  const bestAreaIdx = findBestIndex(
    metricsList.map((m) => m.area),
    'max'
  );
  const bestDownPaymentIdx = findBestIndex(
    metricsList.map((m) => m.downPayment),
    'min'
  );
  const bestInstallmentIdx = findBestIndex(
    metricsList.map((m) => m.periodicInstallment),
    'min'
  );

  const handleRemoveProperty = (prop: PublicProperty) => {
    removeFromCompare(prop.slug);
    removeFromCompare(prop.id);
    const remaining = properties.filter((p) => p.id !== prop.id);
    setProperties(remaining);
    if (remaining.length > 0) {
      router.replace(
        `/compare?ids=${remaining.map((p) => encodeURIComponent(p.slug)).join(',')}`
      );
    } else {
      router.replace('/compare');
    }
  };

  const handleClearAll = () => {
    clearCompare();
    setProperties([]);
    router.replace('/compare');
  };

  const shareWhatsappHref = useMemo(() => {
    if (properties.length === 0) return '#';
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://residenza.company';
    const shareUrl = `${origin}/compare?ids=${properties
      .map((p) => encodeURIComponent(p.slug))
      .join(',')}`;

    const lines = [
      'مقارنة عقارات من منصة ريزيدنزا سوهاج:',
      '',
      ...properties.map((prop, idx) => {
        const m = metricsList[idx];
        const parts = [
          `${idx + 1}) ${prop.title_ar}`,
          `• المنطقة: ${prop.location?.name_ar || 'سوهاج'}`,
          `• السعر: ${formatPriceEgp(prop.price_egp)}`,
        ];
        if (m.pricePerSqm) {
          parts.push(`• سعر المتر: ${formatPriceEgp(m.pricePerSqm)} / م²`);
        }
        if (m.downPayment !== null) {
          parts.push(
            `• المقدم: ${m.downPayment === 0 ? 'بدون مقدم' : formatPriceEgp(m.downPayment)}`
          );
        }
        return parts.join('\n');
      }),
      '',
      `رابط المقارنة المباشر:\n${shareUrl}`,
    ];

    return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
  }, [properties, metricsList]);

  return (
    <div className="bg-[#F8F6F2] py-8 pb-20 sm:py-12">
      <Container>
        {/* Top Luxury Header */}
        <header className="mb-8 flex flex-col justify-between gap-4 rounded-3xl border border-[#EFE7DA] bg-white p-6 shadow-ambient sm:flex-row sm:items-center sm:p-8">
          <div>
            <span className="inline-block rounded-full bg-[#EFE7DA] px-3.5 py-1 text-xs font-bold text-[#B08D57]">
              أداة قرار الشراء الذكي · ريزيدنزا سوهاج
            </span>
            <h1 className="mt-2.5 text-2xl font-extrabold text-[#2B2B2B] sm:text-3xl">
              مقارنة العقارات جنباً إلى جنب
            </h1>
            <p className="mt-1 text-xs text-[#5C5855] sm:text-sm">
              قارن حتى 3 عقارات من حيث السعر، سعر المتر، المساحة، وخطط التقسيط لاختيار الأفضل قيمة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {properties.length > 0 && (
              <a
                href={shareWhatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#136F48] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#0E5637] active:scale-[0.98]"
              >
                <span>مشاركة المقارنة على واتساب</span>
              </a>
            )}

            {properties.length < MAX_COMPARE_ITEMS && (
              <Link
                href="/properties"
                className="rounded-full bg-[#B08D57] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#9F7753] active:scale-[0.98]"
              >
                + إضافة عقار للمقارنة
              </Link>
            )}

            {properties.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="cursor-pointer rounded-full border border-[#2B2B2B]/15 bg-[#F8F6F2] px-4 py-2.5 text-xs font-bold text-[#5C5855] transition hover:bg-[#EFE7DA] hover:text-[#2B2B2B]"
              >
                مسح الكل
              </button>
            )}
          </div>
        </header>

        {/* Loading State */}
        {isLoading ? (
          <div className="rounded-3xl border border-[#EFE7DA] bg-white p-14 text-center shadow-ambient">
            <span className="inline-block h-7 w-7 animate-spin rounded-full border-2 border-[#B08D57] border-t-transparent" />
            <p className="mt-3 text-xs font-bold text-[#5C5855]">
              جارٍ تجهيز جدول مقارنة العقارات...
            </p>
          </div>
        ) : properties.length === 0 ? (
          /* Empty State */
          <div className="mx-auto max-w-xl rounded-3xl border border-[#EFE7DA] bg-white p-10 text-center shadow-ambient sm:p-12">
            <span className="inline-block rounded-full bg-[#EFE7DA] px-4 py-1 text-xs font-bold text-[#B08D57]">
              لا توجد عقارات محددة بعد
            </span>
            <h2 className="mt-4 text-xl font-extrabold text-[#2B2B2B] sm:text-2xl">
              اختر حتى 3 عقارات لبدء المقارنة
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#5C5855] sm:text-sm">
              اضغط على زر «أضف للمقارنة» في أي عقار داخل قائمة العقارات أو على خريطة سوهاج التفاعلية لتقارن الأسعار وخطط التقسيط بسهولة.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/properties"
                className="rounded-full bg-[#B08D57] px-6 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#9F7753]"
              >
                تصفح العقارات
              </Link>
              <Link
                href="/"
                className="rounded-full bg-[#2B2B2B] px-6 py-3 text-xs font-extrabold text-[#F8F6F2] shadow-sm transition hover:bg-[#403E3D]"
              >
                خريطة سوهاج التفاعلية
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Single-item helpful notice */}
            {properties.length === 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B08D57]/40 bg-[#EFE7DA]/65 px-5 py-3.5 text-xs">
                <p className="font-bold text-[#2B2B2B]">
                  أضفت عقاراً واحداً فقط — أضف عقاراً أو عقارين آخرين للاستفادة من المقارنة وإبراز الأفضل قيمة.
                </p>
                <div className="flex items-center gap-2">
                  <Link
                    href="/properties"
                    className="rounded-full bg-[#2B2B2B] px-4 py-1.5 font-bold text-[#F8F6F2] transition hover:bg-[#B08D57]"
                  >
                    تصفح العقارات
                  </Link>
                  <Link
                    href="/"
                    className="rounded-full bg-white px-4 py-1.5 font-bold text-[#2B2B2B] transition hover:bg-[#F8F6F2]"
                  >
                    الخريطة
                  </Link>
                </div>
              </div>
            )}

            {/* Side-by-Side Comparison Table (Sticky First Column on Mobile) */}
            <div className="overflow-hidden rounded-3xl border border-[#EFE7DA] bg-white shadow-ambient">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] table-fixed border-collapse text-start text-xs">
                  <thead>
                    <tr className="border-b border-[#EFE7DA] align-top">
                      <th className="sticky start-0 z-20 w-36 bg-[#F8F6F2] p-4 text-start text-xs font-extrabold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:w-44 sm:p-5">
                        معيار المقارنة
                      </th>
                      {properties.map((prop) => {
                        const primaryImg =
                          prop.images?.find((img) => img.is_primary) ?? prop.images?.[0];
                        const imgUrl = resolveMediaUrl(
                          primaryImg?.url,
                          primaryImg?.file_path
                        );
                        return (
                          <th
                            key={prop.id}
                            className="p-4 text-start font-normal sm:p-5"
                          >
                            <div className="space-y-3">
                              <div className="relative h-40 w-full overflow-hidden rounded-2xl bg-[#EFE7DA] sm:h-48">
                                {imgUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={imgUrl}
                                    alt={prop.title_ar}
                                    loading="lazy"
                                    decoding="async"
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[#B08D57]">
                                    ريزيدنزا سوهاج
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveProperty(prop)}
                                  aria-label={`إزالة ${prop.title_ar}`}
                                  className="absolute end-2 top-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#2B2B2B]/80 text-xs font-bold text-white transition hover:bg-red-600"
                                >
                                  ×
                                </button>
                              </div>

                              <div>
                                <Link
                                  href={`/properties/${prop.slug}`}
                                  className="line-clamp-2 text-sm font-extrabold text-[#2B2B2B] transition hover:text-[#B08D57]"
                                >
                                  {prop.title_ar}
                                </Link>
                                <p className="mt-1 text-[11px] font-semibold text-[#5C5855]">
                                  {prop.location?.name_ar || 'محافظة سوهاج'}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {prop.is_platform_managed ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#403E3D] px-2.5 py-0.5 text-[10px] font-bold text-[#FAF7F2]">
                                    <span>{prop.publisher_name || 'إدارة منصة RESIDENZA'}</span>
                                    <span className="text-[#CEB38F]">✔</span>
                                  </span>
                                ) : prop.company ? (
                                  <Link
                                    href={`/companies/${prop.company.slug}`}
                                    className="inline-flex items-center gap-1 rounded-full bg-[#EFE7DA] px-2.5 py-0.5 text-[10px] font-bold text-[#2B2B2B] transition hover:bg-[#B08D57] hover:text-white"
                                  >
                                    <span>{prop.company.name}</span>
                                    {prop.company.is_verified && (
                                      <span className="text-[#136F48]">✔</span>
                                    )}
                                  </Link>
                                ) : (
                                  <span className="rounded-full bg-[#F8F6F2] px-2.5 py-0.5 text-[10px] font-bold text-[#5C5855]">
                                    {prop.publisher_name || prop.owner_display?.name || 'معلن معتمد'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#EFE7DA] tabular-nums-west">
                    {/* Type & Listing Type */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        نوع العقار والعرض
                      </th>
                      {properties.map((prop) => (
                        <td key={prop.id} className="p-4 sm:px-5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-[#2B2B2B] px-2.5 py-0.5 text-[11px] font-bold text-[#F8F6F2]">
                              {TRANSACTION_LABELS[prop.transaction_type]}
                            </span>
                            <span className="font-bold text-[#2B2B2B]">
                              {prop.category?.name_ar || 'عقار'}
                            </span>
                          </div>
                        </td>
                      ))}
                    </tr>

                    {/* Total Price */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        السعر الإجمالي
                      </th>
                      {properties.map((prop, idx) => (
                        <td key={prop.id} className="p-4 sm:px-5">
                          <p className="text-sm font-black text-[#B08D57]">
                            {formatPriceEgp(prop.price_egp)}
                          </p>
                          {bestTotalPriceIdx === idx && <BestValueBadge />}
                        </td>
                      ))}
                    </tr>

                    {/* Price per sqm */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        سعر المتر
                      </th>
                      {properties.map((prop, idx) => {
                        const pps = metricsList[idx].pricePerSqm;
                        return (
                          <td key={prop.id} className="p-4 sm:px-5">
                            <p className="font-extrabold text-[#2B2B2B]">
                              {pps ? `${formatPriceEgp(pps)} / م²` : '—'}
                            </p>
                            {bestPricePerSqmIdx === idx && <BestValueBadge />}
                          </td>
                        );
                      })}
                    </tr>

                    {/* Area */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        المساحة (م²)
                      </th>
                      {properties.map((prop, idx) => (
                        <td key={prop.id} className="p-4 sm:px-5">
                          <p className="font-extrabold text-[#2B2B2B]">
                            {formatAreaSqm(prop.area_sqm)}
                          </p>
                          {bestAreaIdx === idx && <BestValueBadge />}
                        </td>
                      ))}
                    </tr>

                    {/* Bedrooms */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        غرف النوم
                      </th>
                      {properties.map((prop) => (
                        <td key={prop.id} className="p-4 font-semibold text-[#2B2B2B] sm:px-5">
                          {prop.bedrooms !== null && prop.bedrooms !== undefined
                            ? `${prop.bedrooms} غرف`
                            : '—'}
                        </td>
                      ))}
                    </tr>

                    {/* Bathrooms */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        الحمامات
                      </th>
                      {properties.map((prop) => (
                        <td key={prop.id} className="p-4 font-semibold text-[#2B2B2B] sm:px-5">
                          {prop.bathrooms !== null && prop.bathrooms !== undefined
                            ? `${prop.bathrooms} حمام`
                            : '—'}
                        </td>
                      ))}
                    </tr>

                    {/* Floor */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        الدور
                      </th>
                      {properties.map((prop) => (
                        <td key={prop.id} className="p-4 font-semibold text-[#2B2B2B] sm:px-5">
                          {prop.floor_level !== null && prop.floor_level !== undefined
                            ? prop.total_floors
                              ? `الدور ${prop.floor_level} من ${prop.total_floors}`
                              : `الدور ${prop.floor_level}`
                            : '—'}
                        </td>
                      ))}
                    </tr>

                    {/* Finishing */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        التشطيب
                      </th>
                      {properties.map((prop) => (
                        <td key={prop.id} className="p-4 font-semibold text-[#2B2B2B] sm:px-5">
                          {prop.finishing_type
                            ? FINISHING_TYPE_LABELS[prop.finishing_type] || prop.finishing_type
                            : '—'}
                        </td>
                      ))}
                    </tr>

                    {/* Payment Plan */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        نظام السداد
                      </th>
                      {properties.map((prop, idx) => (
                        <td key={prop.id} className="p-4 sm:px-5">
                          <span className="inline-block rounded-full bg-[#EFE7DA] px-3 py-1 text-[11px] font-bold text-[#8A6346]">
                            {metricsList[idx].paymentModeLabel}
                          </span>
                        </td>
                      ))}
                    </tr>

                    {/* Down Payment */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        المقدم
                      </th>
                      {properties.map((prop, idx) => {
                        const dp = metricsList[idx].downPayment;
                        return (
                          <td key={prop.id} className="p-4 sm:px-5">
                            <p className="font-bold text-[#2B2B2B]">
                              {dp === null
                                ? '—'
                                : dp === 0
                                  ? 'بدون مقدم'
                                  : formatPriceEgp(dp)}
                            </p>
                            {bestDownPaymentIdx === idx && <BestValueBadge />}
                          </td>
                        );
                      })}
                    </tr>

                    {/* Installment Duration */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        سنوات التقسيط
                      </th>
                      {properties.map((prop, idx) => (
                        <td key={prop.id} className="p-4 font-semibold text-[#2B2B2B] sm:px-5">
                          {metricsList[idx].yearsLabel || '—'}
                        </td>
                      ))}
                    </tr>

                    {/* Periodic Installment */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        قيمة القسط
                      </th>
                      {properties.map((prop, idx) => {
                        const inst = metricsList[idx].periodicInstallment;
                        return (
                          <td key={prop.id} className="p-4 sm:px-5">
                            {inst ? (
                              <div>
                                <p className="font-extrabold text-[#2B2B2B]">
                                  {formatPriceEgp(inst)}
                                </p>
                                <span className="text-[11px] font-bold text-[#B08D57]">
                                  {metricsList[idx].frequencyLabel}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[#7D7772]">—</span>
                            )}
                            {bestInstallmentIdx === idx && <BestValueBadge />}
                          </td>
                        );
                      })}
                    </tr>

                    {/* Action Links */}
                    <tr>
                      <th className="sticky start-0 z-10 bg-[#F8F6F2] p-4 text-start font-bold text-[#2B2B2B] shadow-[inset_-1px_0_0_#EFE7DA] sm:px-5">
                        التواصل والتفاصيل
                      </th>
                      {properties.map((prop) => (
                        <td key={prop.id} className="p-4 sm:px-5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/properties/${prop.slug}`}
                              className="rounded-full bg-[#2B2B2B] px-4 py-2 text-[11px] font-bold text-[#F8F6F2] transition hover:bg-[#B08D57]"
                            >
                              التفاصيل ←
                            </Link>
                            {(prop.contact_whatsapp || prop.contact_phone) && (
                              <a
                                href={buildWhatsappUrl(
                                  prop.contact_whatsapp || prop.contact_phone,
                                  `مرحباً، أستفسر عن العقار: ${prop.title_ar} (${prop.reference_code})`
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-full bg-[#E8F6EF] px-3.5 py-2 text-[11px] font-bold text-[#136F48] transition hover:bg-[#136F48] hover:text-white"
                              >
                                واتساب
                              </a>
                            )}
                          </div>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="bg-[#F8F6F2] py-16">
          <Container>
            <div className="rounded-3xl bg-white p-14 text-center text-xs font-bold text-[#5C5855] shadow-ambient">
              جارٍ تحميل صفحة المقارنة...
            </div>
          </Container>
        </div>
      }
    >
      <ComparePageContent />
    </Suspense>
  );
}
