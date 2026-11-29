'use client';

import dynamic from 'next/dynamic';
import type { PropertyMapPin } from '@/types/api';

export const SOHAG_CENTER: [number, number] = [26.5569, 31.6948];
export const SOHAG_DEFAULT_ZOOM = 12;

export interface SohagQuickJump {
  id: string;
  label: string;
  lat: number;
  lng: number;
  zoom: number;
}

export const SOHAG_QUICK_JUMPS: SohagQuickJump[] = [
  { id: 'new-sohag', label: 'سوهاج الجديدة', lat: 26.4394, lng: 31.6725, zoom: 13 },
  { id: 'kawamel', label: 'الكوامل', lat: 26.4636, lng: 31.6736, zoom: 13 },
  { id: 'sohag-city', label: 'مدينة سوهاج', lat: 26.5569, lng: 31.6948, zoom: 13 },
  { id: 'akhmim', label: 'أخميم', lat: 26.5642, lng: 31.7447, zoom: 13 },
];

export interface SohagLuxuryMapProps {
  mode: 'picker' | 'showcase';
  latitude?: number | null;
  longitude?: number | null;
  onChange?: (latitude: number | null, longitude: number | null) => void;
  readOnly?: boolean;
  pinLabel?: string;
  initialPins?: PropertyMapPin[];
  heightClassName?: string;
  className?: string;
}

const SohagLuxuryMapClient = dynamic(() => import('./SohagLuxuryMapClient'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[380px] w-full items-center justify-center rounded-2xl border border-[#CEB38F]/40 bg-[#FAF7F2] text-sm font-medium text-[#5C5855]">
      جاري تحميل خريطة سوهاج التفاعلية...
    </div>
  ),
});

export function SohagLuxuryMap(props: SohagLuxuryMapProps) {
  return <SohagLuxuryMapClient {...props} />;
}

export default SohagLuxuryMap;
