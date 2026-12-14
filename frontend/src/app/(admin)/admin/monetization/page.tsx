'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type {
  AdminProperty,
  MonetizationSettingsData,
  SubscriptionPlanItem,
} from '@/types/api';
import {
  approveAdminPropertyPayment,
  getAdminMonetizationListings,
  getAdminMonetizationSettings,
  updateAdminMonetizationSettings,
} from '@/lib/api/admin';
import { ApiError } from '@/lib/api/client';
import { formatPriceEgp } from '@/lib/utils/format';
import { ModerationStatusBadge } from '@/components/dashboard/StatusBadges';

export default function AdminMonetizationPage() {
  const [settings, setSettings] = useState<MonetizationSettingsData | null>(null);
  const [listings, setListings] = useState<AdminProperty[]>([]);
  const [listingFilter, setListingFilter] = useState<
    '' | 'individual_paid' | 'individual_commission'
  >('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable form states
  const [commissionEnabled, setCommissionEnabled] = useState(true);
  const [defaultCommissionRate, setDefaultCommissionRate] = useState('2.0');
  const [commissionTermsText, setCommissionTermsText] = useState('');
  const [directFeeEnabled, setDirectFeeEnabled] = useState(true);
  const [directListingFee, setDirectListingFee] = useState('200');
  const [directListingDurationDays, setDirectListingDurationDays] = useState('45');
  const [vodafoneCashNumber, setVodafoneCashNumber] = useState('01557377655');
  const [instapayHandle, setInstapayHandle] = useState('residenza@instapay');
  const [foundingTotalSlots, setFoundingTotalSlots] = useState('10');
  const [foundingFreeDays, setFoundingFreeDays] = useState('60');
  const [plans, setPlans] = useState<SubscriptionPlanItem[]>([]);

  const hydrateForm = (data: MonetizationSettingsData) => {
    setSettings(data);
    setCommissionEnabled(data.individual.commission_enabled);
    setDefaultCommissionRate(String(data.individual.default_commission_rate));
    setCommissionTermsText(data.individual.commission_terms_text);
    setDirectFeeEnabled(data.individual.direct_fee_enabled);
    setDirectListingFee(String(data.individual.direct_listing_fee));
    setDirectListingDurationDays(String(data.individual.direct_listing_duration_days));
    setVodafoneCashNumber(data.individual.vodafone_cash_number);
    setInstapayHandle(data.individual.instapay_handle);
    setFoundingTotalSlots(String(data.founding_partner.total_slots));
    setFoundingFreeDays(String(data.founding_partner.free_days));
    setPlans(data.plans);
  };

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [cfgRes, listRes] = await Promise.all([
        getAdminMonetizationSettings(),
        getAdminMonetizationListings({ type: listingFilter }),
      ]);
      if (cfgRes.data) {
        hydrateForm(cfgRes.data);
      }
      setListings(listRes.data ?? []);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'تعذر تحميل إعدادات الباقات والعمولات.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [listingFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handlePlanChange = (
    code: string,
    field: keyof SubscriptionPlanItem,
    value: string | number | boolean
  ) => {
    setPlans((prev) =>
      prev.map((p) => (p.code === code ? { ...p, [field]: value } : p))
    );
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await updateAdminMonetizationSettings({
        commission_enabled: commissionEnabled,
        default_commission_rate: Number(defaultCommissionRate),
        commission_terms_text: commissionTermsText,
        direct_fee_enabled: directFeeEnabled,
        direct_listing_fee: Number(directListingFee),
        direct_listing_duration_days: Number(directListingDurationDays),
        vodafone_cash_number: vodafoneCashNumber,
        instapay_handle: instapayHandle,
        founding_partner_total_slots: Number(foundingTotalSlots),
        founding_partner_free_days: Number(foundingFreeDays),
        plans: plans.map((p) => ({
          code: p.code,
          name_ar: p.name_ar,
          monthly_price: Number(p.monthly_price),
          quarterly_price: Number(p.quarterly_price),
          max_properties: Number(p.max_properties),
          max_posters_per_month: Number(p.max_posters_per_month),
          is_verified_badge: p.is_verified_badge,
          is_featured_on_map: p.is_featured_on_map,
          hero_banner_days: Number(p.hero_banner_days),
          is_active: p.is_active,
        })),
      });
      if (res.data) {
        hydrateForm(res.data);
      }
      setFeedback('تم حفظ إعدادات الباقات والعمولات بنجاح وانعكست مباشرة على الموقع.');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleApprovePayment = async (prop: AdminProperty) => {
    setApprovingId(prop.id);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await approveAdminPropertyPayment(prop.id);
      setFeedback(`تم تأكيد الدفع وتفعيل الإعلان (${prop.reference_code}) بنجاح.`);
      const listRes = await getAdminMonetizationListings({ type: listingFilter });
      setListings(listRes.data ?? []);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'تعذر تأكيد الدفع.');
    } finally {
      setApprovingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="rounded-3xl bg-white p-12 text-center text-sm font-bold text-[#78828A] shadow-ambient">
        جارٍ تحميل لوحة الباقات والعمولات...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 shadow-ambient sm:p-8">
        <div>
          <span className="text-xs font-extrabold text-[#B08D57]">
            النظام المالي المزدوج · B2B & الأفراد
          </span>
          <h2 className="mt-1 text-2xl font-black text-[#2B2B2B]">
            إدارة الباقات والعمولات ورسوم النشر
          </h2>
          <p className="mt-1 text-xs text-[#5C5855]">
            تحكّم لحظي في نسبة عمولة الأفراد، رسوم النشر المباشر، باقات الشركات، ومقاعد الشريك المؤسس.
          </p>
        </div>

        <Link
          href="/pricing"
          target="_blank"
          className="rounded-full border border-[#B08D57]/60 bg-[#FAF7F2] px-5 py-2.5 text-xs font-extrabold text-[#2B2B2B] transition hover:bg-[#B08D57] hover:text-white"
        >
          معاينة صفحة الباقات العامة ↗
        </Link>
      </div>

      {feedback && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-xs font-bold text-emerald-800">
          ✓ {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-xs font-bold text-red-700">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="space-y-8">
        {/* 1. Individual Monetization Settings */}
        <section className="rounded-3xl bg-white p-6 shadow-ambient sm:p-8 space-y-6">
          <div className="border-b border-[#EFE7DA] pb-4">
            <h3 className="text-lg font-extrabold text-[#2B2B2B]">
              1) إعدادات إعلانات الملاك الأفراد
            </h3>
            <p className="mt-1 text-xs text-[#5C5855]">
              تظهر هذه الخيارات للملاك الأفراد عند إضافة عقار جديد في البوابة.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Commission Option */}
            <div className="rounded-2xl border border-[#EFE7DA] bg-[#FAF7F2] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-[#2B2B2B]">
                  خيار العرض المجاني بالعمولة (مع إخفاء الرقم)
                </span>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={commissionEnabled}
                    onChange={(e) => setCommissionEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#B08D57]"
                  />
                  <span>{commissionEnabled ? 'مفعّل' : 'متوقف'}</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#403E3D]">
                  نسبة العمولة الافتراضية (%)
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  max="25"
                  value={defaultCommissionRate}
                  onChange={(e) => setDefaultCommissionRate(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#CEB38F]/60 bg-white px-4 py-2.5 text-sm font-bold text-[#2B2B2B] tabular-nums-west"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#403E3D]">
                  نص اتفاقية العمولة القانونية (يوافق عليها المالك)
                </label>
                <textarea
                  rows={4}
                  value={commissionTermsText}
                  onChange={(e) => setCommissionTermsText(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#CEB38F]/60 bg-white px-4 py-2.5 text-xs leading-relaxed text-[#2B2B2B]"
                />
              </div>
            </div>

            {/* Direct Paid Fee Option */}
            <div className="rounded-2xl border border-[#EFE7DA] bg-[#FAF7F2] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-[#2B2B2B]">
                  خيار العرض المباشر برقم المالك (رسوم نشر)
                </span>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={directFeeEnabled}
                    onChange={(e) => setDirectFeeEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#B08D57]"
                  />
                  <span>{directFeeEnabled ? 'مفعّل' : 'متوقف'}</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#403E3D]">
                    رسوم النشر (ج.م)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={directListingFee}
                    onChange={(e) => setDirectListingFee(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#CEB38F]/60 bg-white px-4 py-2.5 text-sm font-bold text-[#2B2B2B] tabular-nums-west"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#403E3D]">
                    مدة الظهور (يوم)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={directListingDurationDays}
                    onChange={(e) => setDirectListingDurationDays(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#CEB38F]/60 bg-white px-4 py-2.5 text-sm font-bold text-[#2B2B2B] tabular-nums-west"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#403E3D]">
                    رقم فودافون كاش
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={vodafoneCashNumber}
                    onChange={(e) => setVodafoneCashNumber(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#CEB38F]/60 bg-white px-4 py-2.5 text-sm font-bold text-[#2B2B2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#403E3D]">
                    حساب InstaPay
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={instapayHandle}
                    onChange={(e) => setInstapayHandle(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#CEB38F]/60 bg-white px-4 py-2.5 text-sm font-bold text-[#2B2B2B]"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Founding Partner & B2B Company Plans */}
        <section className="rounded-3xl bg-white p-6 shadow-ambient sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE7DA] pb-4">
            <div>
              <h3 className="text-lg font-extrabold text-[#2B2B2B]">
                2) باقات الشركات والمطورين ومقاعد الشريك المؤسس
              </h3>
              <p className="mt-1 text-xs text-[#5C5855]">
                المتبقي حالياً من مقاعد الشريك المؤسس:{' '}
                <strong className="text-[#B08D57] tabular-nums-west">
                  {settings?.founding_partner.remaining_slots ?? 0} من{' '}
                  {settings?.founding_partner.total_slots ?? 10}
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#5C5855]">
                  إجمالي مقاعد الشريك المؤسس
                </label>
                <input
                  type="number"
                  min="0"
                  value={foundingTotalSlots}
                  onChange={(e) => setFoundingTotalSlots(e.target.value)}
                  className="mt-1 w-28 rounded-xl border border-[#CEB38F]/60 bg-[#FAF7F2] px-3 py-1.5 text-sm font-bold tabular-nums-west"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C5855]">
                  أيام التجربة المجانية
                </label>
                <input
                  type="number"
                  min="1"
                  value={foundingFreeDays}
                  onChange={(e) => setFoundingFreeDays(e.target.value)}
                  className="mt-1 w-28 rounded-xl border border-[#CEB38F]/60 bg-[#FAF7F2] px-3 py-1.5 text-sm font-bold tabular-nums-west"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.code}
                className="rounded-2xl border border-[#EFE7DA] bg-[#FAF7F2] p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-[#2B2B2B] px-3 py-0.5 text-[11px] font-extrabold text-[#EFE7DA]">
                    {plan.code}
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={plan.is_active}
                      onChange={(e) =>
                        handlePlanChange(plan.code, 'is_active', e.target.checked)
                      }
                      className="h-4 w-4 accent-[#B08D57]"
                    />
                    <span>نشطة</span>
                  </label>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#5C5855]">
                    اسم الباقة بالعربية
                  </label>
                  <input
                    type="text"
                    value={plan.name_ar}
                    onChange={(e) =>
                      handlePlanChange(plan.code, 'name_ar', e.target.value)
                    }
                    className="mt-1 w-full rounded-xl border border-[#CEB38F]/60 bg-white px-3 py-2 text-xs font-bold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[#5C5855]">
                      الشهري (ج.م)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={plan.monthly_price}
                      onChange={(e) =>
                        handlePlanChange(plan.code, 'monthly_price', Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-xl border border-[#CEB38F]/60 bg-white px-3 py-2 text-xs font-bold tabular-nums-west"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#5C5855]">
                      ربع سنوي (ج.م)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={plan.quarterly_price}
                      onChange={(e) =>
                        handlePlanChange(plan.code, 'quarterly_price', Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-xl border border-[#CEB38F]/60 bg-white px-3 py-2 text-xs font-bold tabular-nums-west"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-[#5C5855]">
                      حد العقارات
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={plan.max_properties}
                      onChange={(e) =>
                        handlePlanChange(plan.code, 'max_properties', Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-xl border border-[#CEB38F]/60 bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums-west"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#5C5855]">
                      بوستر/شهر
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={plan.max_posters_per_month}
                      onChange={(e) =>
                        handlePlanChange(
                          plan.code,
                          'max_posters_per_month',
                          Number(e.target.value)
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-[#CEB38F]/60 bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums-west"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#5C5855]">
                      أيام البانر
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={plan.hero_banner_days}
                      onChange={(e) =>
                        handlePlanChange(plan.code, 'hero_banner_days', Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-xl border border-[#CEB38F]/60 bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums-west"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-bold text-[#403E3D]">
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={plan.is_verified_badge}
                      onChange={(e) =>
                        handlePlanChange(plan.code, 'is_verified_badge', e.target.checked)
                      }
                      className="h-3.5 w-3.5 accent-[#B08D57]"
                    />
                    <span>شارة توثيق ✔</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={plan.is_featured_on_map}
                      onChange={(e) =>
                        handlePlanChange(plan.code, 'is_featured_on_map', e.target.checked)
                      }
                      className="h-3.5 w-3.5 accent-[#B08D57]"
                    />
                    <span>تمييز بالخريطة</span>
                  </label>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="cursor-pointer rounded-full bg-[#B08D57] px-8 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#9B7A47] disabled:opacity-60"
            >
              {isSaving ? 'جارٍ الحفظ...' : 'حفظ كل إعدادات الباقات والعمولات'}
            </button>
          </div>
        </section>
      </form>

      {/* 3. Individual Paid & Commission Listings Review Queue */}
      <section className="rounded-3xl bg-white p-6 shadow-ambient sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE7DA] pb-4">
          <div>
            <h3 className="text-lg font-extrabold text-[#2B2B2B]">
              3) متابعة إعلانات الأفراد (المدفوعة والعمولة)
            </h3>
            <p className="mt-1 text-xs text-[#5C5855]">
              يظهر رقم المالك الحقيقي هنا للإدارة فقط؛ في إعلانات العمولة يتم إخفاؤه تلقائياً عن الجمهور.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { value: '' as const, label: 'الكل' },
              { value: 'individual_paid' as const, label: 'رسوم نشر مباشر' },
              { value: 'individual_commission' as const, label: 'نظام العمولة' },
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setListingFilter(tab.value)}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  listingFilter === tab.value
                    ? 'bg-[#2B2B2B] text-white'
                    : 'bg-[#FAF7F2] text-[#403E3D] hover:bg-[#EFE7DA]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {listings.length === 0 ? (
          <p className="py-8 text-center text-xs font-semibold text-[#78828A]">
            لا توجد إعلانات أفراد مطابقة لهذا الفلتر حالياً.
          </p>
        ) : (
          <div className="space-y-3">
            {listings.map((prop) => {
              const isPaidMode = prop.listing_monetization_type === 'individual_paid';
              const isPendingPay = prop.payment_status === 'pending_payment';
              return (
                <div
                  key={prop.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-[#EFE7DA] bg-[#FAF7F2]/60 p-4 lg:flex-row lg:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#B08D57] tabular-nums-west">
                        {prop.reference_code}
                      </span>
                      <ModerationStatusBadge status={prop.moderation_status} />
                      <span
                        className={`rounded-full px-3 py-0.5 text-[11px] font-extrabold ${
                          isPaidMode
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-[#2B2B2B] text-[#EFE7DA]'
                        }`}
                      >
                        {isPaidMode
                          ? `نشر مباشر (${prop.payment_status === 'paid' ? 'مدفوع ✓' : 'بانتظار الدفع'})`
                          : `عمولة ${prop.agreed_commission_rate ?? 2}% (الرقم مخفي)`}
                      </span>
                    </div>

                    <h4 className="text-sm font-extrabold text-[#2B2B2B]">
                      {prop.title_ar} — {formatPriceEgp(prop.price_egp)}
                    </h4>

                    <p className="text-xs text-[#5C5855] tabular-nums-west">
                      المالك: <strong className="text-[#2B2B2B]">{prop.user?.name || 'غير محدد'}</strong> · الهاتف الحقيقي:{' '}
                      <strong dir="ltr" className="text-[#136F48]">
                        {prop.contact_phone}
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isPaidMode && isPendingPay && (
                      <button
                        type="button"
                        disabled={approvingId === prop.id}
                        onClick={() => void handleApprovePayment(prop)}
                        className="cursor-pointer rounded-full bg-[#136F48] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-[#0F5A3A] disabled:opacity-60"
                      >
                        {approvingId === prop.id
                          ? 'جارٍ التفعيل...'
                          : '✓ تأكيد الدفع وتفعيل الإعلان'}
                      </button>
                    )}

                    <Link
                      href={`/admin/properties/${prop.id}`}
                      className="rounded-full border border-[#CEB38F]/60 bg-white px-4 py-2 text-xs font-bold text-[#2B2B2B] hover:bg-[#EFE7DA]"
                    >
                      مراجعة التفاصيل
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
