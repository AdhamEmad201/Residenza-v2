import React from 'react';
import Link from 'next/link';
import type { PublicProperty } from '@/types/api';
import { formatPriceEgp } from '@/lib/utils/format';
import {
  PAYMENT_METHOD_LABELS,
  RENTAL_PERIOD_LABELS,
  TRANSACTION_LABELS,
} from '@/lib/api/public';

export interface PricingBreakdownProps {
  property: PublicProperty;
}

export function PricingBreakdown({ property }: PricingBreakdownProps) {
  const isRent = property.transaction_type === 'rent';
  const paymentOption =
    property.payment_option ||
    (property.payment_method === 'installment'
      ? 'installments'
      : property.payment_method === 'cash_or_installment'
        ? 'both'
        : 'cash');

  const isDualSale =
    !isRent &&
    paymentOption === 'both' &&
    Boolean(property.installment_price_egp) &&
    property.installment_price_egp !== property.price_egp;
  const isInstallmentSupported =
    !isRent && (paymentOption === 'installments' || paymentOption === 'both');

  const downPaymentValue =
    property.down_payment_egp !== null && property.down_payment_egp !== undefined
      ? parseFloat(property.down_payment_egp)
      : null;

  const totalInstallmentBase = property.installment_price_egp
    ? parseFloat(property.installment_price_egp)
    : parseFloat(property.price_egp);

  const remainingAmount =
    !isNaN(totalInstallmentBase) && downPaymentValue !== null
      ? Math.max(0, totalInstallmentBase - downPaymentValue)
      : null;

  const years =
    property.installment_years ||
    (property.installment_period_months
      ? Math.max(1, Math.round(property.installment_period_months / 12))
      : null);

  const frequency = property.installment_frequency || 'monthly';
  const periodsPerYear =
    frequency === 'quarterly' ? 4 : frequency === 'semi_annual' ? 2 : 12;
  const totalPeriods = years
    ? years * periodsPerYear
    : property.installment_period_months || 0;

  const frequencyLabel =
    frequency === 'quarterly'
      ? 'كل 3 أشهر'
      : frequency === 'semi_annual'
        ? 'كل 6 أشهر'
        : 'شهرياً';

  const estimatedInstallment =
    isInstallmentSupported && totalPeriods > 0 && !isNaN(totalInstallmentBase)
      ? Math.max(
          0,
          (totalInstallmentBase - (downPaymentValue && downPaymentValue > 0 ? downPaymentValue : 0)) /
            totalPeriods
        )
      : null;

  return (
    <section
      aria-label="البيان المالي وخيارات السداد"
      className="rounded-3xl bg-white p-5 shadow-ambient sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-6">
        <div>
          <span className="text-xs font-bold text-[#9F7753]">
            الشفافية المالية الكاملة
          </span>
          <h2 className="mt-1 text-xl font-bold text-[#403E3D]">
            تفاصيل السعر وخطة السداد
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-full bg-[#403E3D] px-4 py-1.5 text-[#FAF7F2]">
            {TRANSACTION_LABELS[property.transaction_type]}
          </span>
          {property.payment_method && (
            <span className="rounded-full bg-[#F3EAD8] px-4 py-1.5 text-[#8A6346]">
              {PAYMENT_METHOD_LABELS[property.payment_method]}
            </span>
          )}
        </div>
      </div>

      {/* Primary Financial Panels */}
      {isRent ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-[#FAF7F2] p-5">
            <span className="text-xs font-bold text-[#78828A]">القيمة الإيجارية</span>
            <p className="mt-2 text-3xl font-extrabold text-[#131E26] tabular-nums-west">
              {formatPriceEgp(property.price_egp)}
              {property.rental_period && (
                <span className="ms-2 text-xs font-bold text-[#A67C33]">
                  ({RENTAL_PERIOD_LABELS[property.rental_period]})
                </span>
              )}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF7F2] p-5">
            <span className="text-xs font-bold text-[#78828A]">مبلغ التأمين</span>
            <p className="mt-2 text-2xl font-bold text-[#131E26] tabular-nums-west">
              {property.insurance_deposit_egp !== null &&
              property.insurance_deposit_egp !== undefined
                ? parseFloat(property.insurance_deposit_egp) === 0
                  ? 'بدون تأمين (0 ج.م)'
                  : formatPriceEgp(property.insurance_deposit_egp)
                : 'يُحدد عند التعاقد'}
            </p>
          </div>
        </div>
      ) : isDualSale && property.installment_price_egp ? (
        /* UD-02 = B: Separate Cash & Installment Pricing Cards */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-[#FAF7F2] p-6">
            <span className="inline-block rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#131E26] shadow-2xs">
              سعر الدفع الكاش (النقدي الفوري)
            </span>
            <p className="mt-3 text-3xl font-extrabold text-[#131E26] tabular-nums-west">
              {formatPriceEgp(property.price_egp)}
            </p>
            <p className="mt-1.5 text-xs text-[#78828A]">
              القيمة النهائية في حال السداد النقدي الكامل عند التعاقد
            </p>
          </div>

          <div className="rounded-2xl bg-[#F7EFE0]/75 p-6">
            <span className="inline-block rounded-full bg-[#C59B4E] px-3 py-1 text-[11px] font-bold text-white">
              إجمالي السعر بالتقسيط
            </span>
            <p className="mt-3 text-3xl font-extrabold text-[#A67C33] tabular-nums-west">
              {formatPriceEgp(property.installment_price_egp)}
            </p>
            <p className="mt-1.5 text-xs text-[#8E6722]">
              إجمالي قيمة الوحدة شاملة جدول تسهيلات السداد
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#FAF7F2] p-6">
          <span className="text-xs font-bold text-[#78828A]">
            {property.payment_method === 'installment'
              ? 'إجمالي سعر الوحدة بالتقسيط'
              : 'سعر البيع المطلوب'}
          </span>
          <p className="mt-2 text-3xl font-extrabold text-[#131E26] tabular-nums-west">
            {formatPriceEgp(property.price_egp)}
          </p>
        </div>
      )}

      {/* Project Pricing, Premiums, Garden/Roof/Parking & Maintenance Breakdown (Conditional — zero empty rows) */}
      {(property.project ||
        (property.price_per_sqm && property.price_per_sqm > 0) ||
        (property.applied_premium_rules && property.applied_premium_rules.length > 0) ||
        (property.garden_price_total && property.garden_price_total > 0) ||
        (property.roof_price_total && property.roof_price_total > 0) ||
        (property.has_parking && property.parking_price && property.parking_price > 0) ||
        (property.maintenance_deposit_amount && property.maintenance_deposit_amount > 0)) && (
        <div className="mt-5 space-y-4 rounded-2xl border border-[#EFE7DA] bg-[#FAF7F2]/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#2B2B2B]">
              تفاصيل التسعير والملحقات
            </h3>
            {property.project && (
              <Link
                href={`/projects/${property.project.slug}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2B2B] px-3.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#B08D57]"
              >
                <span>المشروع: {property.project.name}</span>
                <span aria-hidden="true">←</span>
              </Link>
            )}
          </div>

          {property.applied_premium_rules && property.applied_premium_rules.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#7D7772]">بنود التميز المطبقة:</span>
              {property.applied_premium_rules.map((rule, idx) => (
                <span
                  key={`${rule.label}-${idx}`}
                  className="rounded-full bg-[#EFE7DA] px-2.5 py-0.5 text-[11px] font-bold text-[#2B2B2B] tabular-nums-west"
                >
                  {rule.label} (+{rule.percent}%)
                </span>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 tabular-nums-west">
            {property.price_per_sqm && property.price_per_sqm > 0 && (
              <div className="rounded-xl bg-white p-3.5 shadow-2xs">
                <span className="block text-[11px] font-bold text-[#7D7772]">سعر المتر النهائي</span>
                <span className="mt-1 block text-sm font-extrabold text-[#2B2B2B]">
                  {formatPriceEgp(property.price_per_sqm)} / م²
                </span>
              </div>
            )}

            {property.garden_price_total && property.garden_price_total > 0 && (
              <div className="rounded-xl bg-white p-3.5 shadow-2xs">
                <span className="block text-[11px] font-bold text-[#7D7772]">
                  الحديقة{property.garden_area_sqm ? ` (${property.garden_area_sqm} م²)` : ''}
                </span>
                <span className="mt-1 block text-sm font-extrabold text-[#2B2B2B]">
                  {formatPriceEgp(property.garden_price_total)}
                </span>
              </div>
            )}

            {property.roof_price_total && property.roof_price_total > 0 && (
              <div className="rounded-xl bg-white p-3.5 shadow-2xs">
                <span className="block text-[11px] font-bold text-[#7D7772]">
                  الرووف{property.roof_area_sqm ? ` (${property.roof_area_sqm} م²)` : ''}
                </span>
                <span className="mt-1 block text-sm font-extrabold text-[#2B2B2B]">
                  {formatPriceEgp(property.roof_price_total)}
                </span>
              </div>
            )}

            {property.has_parking && property.parking_price && property.parking_price > 0 && (
              <div className="rounded-xl bg-white p-3.5 shadow-2xs">
                <span className="block text-[11px] font-bold text-[#7D7772]">الباركينج / الجراج</span>
                <span className="mt-1 block text-sm font-extrabold text-[#2B2B2B]">
                  {formatPriceEgp(property.parking_price)}
                </span>
              </div>
            )}

            {property.maintenance_deposit_amount && property.maintenance_deposit_amount > 0 && (
              <div className="rounded-xl border border-[#B08D57]/30 bg-[#EFE7DA]/50 p-3.5">
                <span className="block text-[11px] font-bold text-[#8A6346]">
                  وديعة الصيانة{property.maintenance_deposit_percent ? ` (${property.maintenance_deposit_percent}%)` : ''}
                </span>
                <span className="mt-1 block text-sm font-extrabold text-[#2B2B2B]">
                  {formatPriceEgp(property.maintenance_deposit_amount)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Installment Schedule Breakdown (خطة السداد) */}
      {isInstallmentSupported && (
        <div className="mt-5 space-y-3">
          <h3 className="text-sm font-extrabold text-[#403E3D]">خطة السداد</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 tabular-nums-west">
            <div className="rounded-2xl bg-[#FAF7F2] p-4">
              <span className="block text-[11px] font-bold text-[#78828A]">مقدم التعاقد</span>
              <span className="mt-1 block text-base font-extrabold text-[#131E26]">
                {downPaymentValue === null
                  ? 'بالاتفاق'
                  : downPaymentValue === 0
                    ? 'بدون مقدم (0 ج.م)'
                    : formatPriceEgp(downPaymentValue)}
              </span>
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] p-4">
              <span className="block text-[11px] font-bold text-[#78828A]">المبلغ المتبقي</span>
              <span className="mt-1 block text-base font-extrabold text-[#131E26]">
                {remainingAmount !== null ? formatPriceEgp(remainingAmount) : 'حسب الاتفاق'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] p-4">
              <span className="block text-[11px] font-bold text-[#78828A]">مدة التقسيط</span>
              <span className="mt-1 block text-base font-extrabold text-[#131E26]">
                {years ? `${years} سنوات` : property.installment_period_months ? `${property.installment_period_months} شهر` : 'بالاتفاق'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#F7EFE0]/70 p-4">
              <span className="block text-[11px] font-bold text-[#8E6722]">
                القسط التقديري
              </span>
              <span className="mt-1 block text-base font-extrabold text-[#A67C33]">
                {estimatedInstallment !== null
                  ? `${formatPriceEgp(Math.round(estimatedInstallment))} / ${frequencyLabel}`
                  : 'حسب جدول الدفعات'}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
