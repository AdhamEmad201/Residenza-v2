'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type {
  Category,
  Location,
  MonetizationSettingsData,
  PortalProperty,
} from '@/types/api';
import {
  getPublicCategories,
  getPublicLocations,
  getPublicMonetizationSettings,
  getPublicSiteConfig,
} from '@/lib/api/public';
import { createPortalProperty, getMyCompany, PortalPropertyPayload } from '@/lib/api/portal';
import type { CompanyProject } from '@/types/company';
import { PropertyForm } from '@/components/dashboard/PropertyForm';
import { useAuth } from '@/lib/auth/AuthContext';
import { canAccessCompanyIdentity } from '@/lib/auth/companyIdentity';

export default function NewPortalPropertyPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [companyProjects, setCompanyProjects] = useState<CompanyProject[]>([]);
  const [monetizationSettings, setMonetizationSettings] =
    useState<MonetizationSettingsData | null>(null);
  const [platformPublisher, setPlatformPublisher] = useState<{
    name: string;
    phone: string;
    whatsapp: string;
  } | null>(null);
  const [isLoadingTaxonomy, setIsLoadingTaxonomy] = useState(true);
  const [pendingPaymentProperty, setPendingPaymentProperty] =
    useState<PortalProperty | null>(null);

  useEffect(() => {
    let active = true;
    const shouldFetchCompany = canAccessCompanyIdentity(user);
    async function loadTaxonomy() {
      setIsLoadingTaxonomy(true);
      const [cats, locs, siteCfg, monetizationCfg, myCompanyRes] = await Promise.all([
        getPublicCategories(),
        getPublicLocations(),
        getPublicSiteConfig(),
        getPublicMonetizationSettings(),
        shouldFetchCompany ? getMyCompany().catch(() => null) : Promise.resolve(null),
      ]);
      if (active) {
        setCategories(cats);
        setLocations(locs);
        setMonetizationSettings(monetizationCfg);
        if (myCompanyRes?.data?.projects) {
          setCompanyProjects(myCompanyRes.data.projects);
        } else {
          setCompanyProjects([]);
        }
        if (siteCfg?.platform_publisher) {
          setPlatformPublisher(siteCfg.platform_publisher);
        }
        setIsLoadingTaxonomy(false);
      }
    }
    void loadTaxonomy();
    return () => {
      active = false;
    };
  }, [user]);

  const handleCreate = async (payload: PortalPropertyPayload) => {
    const res = await createPortalProperty(payload);
    if (
      res.data?.listing_monetization_type === 'individual_paid' &&
      res.data?.payment_status === 'pending_payment'
    ) {
      setPendingPaymentProperty(res.data);
      return;
    }

    if (res.data?.id) {
      router.push(`/portal/properties/${res.data.id}/edit?created=1`);
    } else {
      router.push('/portal');
    }
  };

  const isIndividualOwner =
    user?.role !== 'admin' && user?.account_type === 'individual';
  const hasAutoPublish = Boolean(user?.can_auto_publish || user?.role === 'admin');

  const fee = monetizationSettings?.individual.direct_listing_fee ?? 200;
  const durationDays =
    monetizationSettings?.individual.direct_listing_duration_days ?? 45;
  const vfNumber =
    monetizationSettings?.individual.vodafone_cash_number ?? '01557377655';
  const instapayHandle =
    monetizationSettings?.individual.instapay_handle ?? 'residenza@instapay';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#F3EDE2] p-6 sm:p-8">
        <div>
          <span className="inline-block rounded-full bg-white px-3.5 py-1 text-xs font-bold text-[#A67C33]">
            طرح عقار جديد · محافظة سوهاج
          </span>
          <h2 className="mt-3 text-2xl font-extrabold text-[#131E26] sm:text-3xl">
            إدراج وحدة عقارية جديدة
          </h2>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#4A555E]">
            أدخل البيانات الأساسية والمالية للعقار، وبعد الحفظ ستنتقل مباشرة لرفع الصور العامة ومستندات إثبات الملكية أو التفويض.
          </p>
        </div>

        <Link
          href="/portal"
          className="rounded-full bg-white px-5 py-2.5 text-xs font-bold text-[#131E26] shadow-2xs transition hover:bg-[#131E26] hover:text-white"
        >
          العودة إلى عقاراتي &#8592;
        </Link>
      </div>

      {hasAutoPublish && !pendingPaymentProperty && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-[#136F48]/25 bg-[#E8F6EF] px-5 py-3.5 text-xs font-bold text-[#136F48]"
        >
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#136F48]" />
          <span>
            حسابك مفعّل للنشر المباشر — سيظهر العقار فور الحفظ دون انتظار المراجعة.
          </span>
        </div>
      )}

      {pendingPaymentProperty ? (
        <div className="rounded-3xl border-2 border-[#B08D57] bg-white p-7 shadow-ambient-lg sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full bg-amber-100 px-4 py-1 text-xs font-extrabold text-amber-900">
              بانتظار تأكيد رسوم النشر المباشر
            </span>
            <span className="font-mono text-xs font-extrabold text-[#B08D57] tabular-nums-west">
              كود الإعلان: {pendingPaymentProperty.reference_code}
            </span>
          </div>

          <div>
            <h3 className="text-2xl font-black text-[#2B2B2B]">
              تم استلام إعلانك بنجاح! خطوة واحدة لتفعيله فوراً
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#5C5855] tabular-nums-west">
              لتفعيل ظهور إعلانك برقمك الشخصي المباشر لمدة <strong>{durationDays} يوماً</strong> بدون أي عمولة بيع، يرجى تحويل رسوم النشر بقيمة{' '}
              <strong className="text-[#B08D57]">{fee} ج.م</strong> عبر إحدى الوسيلتين التاليتين ثم إرسال صورة الإيصال على واتساب الإدارة:
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#EFE7DA] bg-[#FAF7F2] p-5">
              <div className="text-xs font-extrabold text-[#B08D57]">فودافون كاش (Vodafone Cash)</div>
              <div dir="ltr" className="mt-2 text-xl font-black text-[#2B2B2B] tabular-nums-west">
                {vfNumber}
              </div>
            </div>
            <div className="rounded-2xl border border-[#EFE7DA] bg-[#FAF7F2] p-5">
              <div className="text-xs font-extrabold text-[#B08D57]">إنستا باي (InstaPay)</div>
              <div dir="ltr" className="mt-2 text-xl font-black text-[#2B2B2B]">
                {instapayHandle}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={`https://wa.me/2${vfNumber.replace(/\D/g, '').replace(/^2/, '')}?text=${encodeURIComponent(
                `مرحباً إدارة ريزيدنزا، قمت بتحويل رسوم النشر المباشر (${fee} ج.م) لتفعيل إعلاني رقم: ${pendingPaymentProperty.reference_code}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#136F48] px-7 py-3 text-xs font-extrabold text-white transition hover:bg-[#0F5A3A]"
            >
              إرسال إيصال التحويل عبر واتساب الآن
            </a>
            <Link
              href={`/portal/properties/${pendingPaymentProperty.id}/edit?created=1`}
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#CEB38F] bg-[#FAF7F2] px-6 py-3 text-xs font-extrabold text-[#2B2B2B] transition hover:bg-[#EFE7DA]"
            >
              استكمال صور ومستندات العقار ←
            </Link>
          </div>
        </div>
      ) : isLoadingTaxonomy ? (
        <div className="rounded-3xl bg-white p-12 text-center text-xs font-bold text-[#78828A] shadow-ambient">
          جارٍ تحميل شجرة التصنيفات ومناطق سوهاج...
        </div>
      ) : (
        <PropertyForm
          mode="portal-create"
          categories={categories}
          locations={locations}
          projects={companyProjects}
          isIndividualOwner={isIndividualOwner}
          canAutoPublish={hasAutoPublish}
          monetizationSettings={monetizationSettings}
          defaultPhone={
            user?.role === 'admin'
              ? platformPublisher?.phone || '01557377655'
              : user?.phone || ''
          }
          defaultWhatsapp={
            user?.role === 'admin'
              ? platformPublisher?.whatsapp || '01557377655'
              : user?.whatsapp_number || user?.phone || ''
          }
          onSubmit={handleCreate}
        />
      )}
    </div>
  );
}
