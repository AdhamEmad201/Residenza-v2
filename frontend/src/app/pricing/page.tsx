import React from 'react';
import type { Metadata } from 'next';
import { getPublicMonetizationSettings } from '@/lib/api/public';
import { PricingClient } from './PricingClient';
import type { MonetizationSettingsData } from '@/types/api';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'الباقات والأسعار وانضمام الشركات | ريزيدنزا سوهاج',
  description:
    'تعرف على باقات الشركات والمطورين العقاريين وسجّل شركتك في ريزيدنزا سوهاج، أو اختر نظام النشر المناسب لك كمالك فرد (عرض مجاني بالعمولة أو نشر مباشر برسوم رمزية).',
  openGraph: {
    title: 'الباقات والأسعار وانضمام الشركات | ريزيدنزا سوهاج',
    description:
      'باقات مرنة للشركات والمطورين مع عرض الشريك المؤسس المجاني، وخيارات شفافة للملاك الأفراد في سوهاج.',
    type: 'website',
    locale: 'ar_EG',
  },
};

const FALLBACK_SETTINGS: MonetizationSettingsData = {
  individual: {
    commission_enabled: true,
    default_commission_rate: 2.0,
    commission_terms_text: '',
    direct_fee_enabled: true,
    direct_listing_fee: 200,
    direct_listing_duration_days: 45,
    vodafone_cash_number: '01557377655',
    instapay_handle: 'residenza@instapay',
  },
  founding_partner: {
    total_slots: 10,
    used_slots: 0,
    remaining_slots: 10,
    free_days: 60,
  },
  plans: [
    {
      id: 1,
      code: 'starter',
      name_ar: 'باقة البداية (Starter)',
      monthly_price: 450,
      quarterly_price: 1200,
      max_properties: 15,
      max_posters_per_month: 15,
      is_verified_badge: true,
      is_featured_on_map: false,
      hero_banner_days: 0,
      sort_order: 1,
      is_active: true,
    },
    {
      id: 2,
      code: 'pro',
      name_ar: 'باقة النمو الاحترافية (Pro)',
      monthly_price: 950,
      quarterly_price: 2500,
      max_properties: 50,
      max_posters_per_month: 60,
      is_verified_badge: true,
      is_featured_on_map: true,
      hero_banner_days: 7,
      sort_order: 2,
      is_active: true,
    },
    {
      id: 3,
      code: 'developer_vip',
      name_ar: 'باقة المطورين (Developer VIP)',
      monthly_price: 1950,
      quarterly_price: 5200,
      max_properties: 250,
      max_posters_per_month: 250,
      is_verified_badge: true,
      is_featured_on_map: true,
      hero_banner_days: 30,
      sort_order: 3,
      is_active: true,
    },
  ],
};

export default async function PricingPage() {
  const settings = (await getPublicMonetizationSettings()) ?? FALLBACK_SETTINGS;
  return <PricingClient settings={settings} />;
}
