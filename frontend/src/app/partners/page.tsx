import React from 'react';
import type { Metadata } from 'next';
import { PartnersLandingClient } from './PartnersLandingClient';

export const metadata: Metadata = {
  title: 'للشركات والمطورين العقاريين — انضم كشريك في ريزيدنزا سوهاج',
  description:
    'اعرض مشاريعك ووحداتك على خريطة سوهاج التفاعلية ووصل للمغتربين والمشترين الجادين مع بوسترات QR تلقائية وصفحة شركة رسمية موثقة — مجاناً لأول 10 شركات.',
  openGraph: {
    title: 'للشركات والمطورين العقاريين | ريزيدنزا سوهاج',
    description:
      'اعرض مشاريعك ووحداتك على خريطة سوهاج التفاعلية ووصل للمغتربين والمشترين الجادين. باقة الشريك المؤسس مجاناً لأول 10 شركات.',
    type: 'website',
    locale: 'ar_EG',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'للشركات والمطورين العقاريين | ريزيدنزا سوهاج',
    description:
      'اعرض مشاريعك ووحداتك على خريطة سوهاج التفاعلية مع بوسترات QR وصفحة شركة رسمية موثقة.',
  },
};

export default function PartnersPage() {
  return <PartnersLandingClient />;
}
