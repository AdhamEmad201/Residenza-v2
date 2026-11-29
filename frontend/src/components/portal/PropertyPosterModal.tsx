'use client';

import React, { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { QRCodeSVG } from 'qrcode.react';
import type { PortalProperty } from '@/types/api';
import {
  FINISHING_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  RENTAL_PERIOD_LABELS,
  TRANSACTION_LABELS,
} from '@/lib/api/public';
import { resolveRuntimeUrl } from '@/lib/api/client';
import { formatAreaSqm, formatPriceEgp } from '@/lib/utils/format';

export type PosterFormat = 'story' | 'square';

export interface PosterCompanyInfo {
  name: string;
  logo_url?: string | null;
}

export interface PropertyPosterModalProps {
  property: PortalProperty | null;
  company?: PosterCompanyInfo | null;
  onClose: () => void;
}

function toSafePosterImageSrc(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const resolved = resolveRuntimeUrl(rawUrl);
  if (!resolved) return null;

  if (resolved.startsWith('/')) {
    return resolved;
  }

  try {
    const parsed = new URL(resolved);
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
      return resolved;
    }
    if (
      parsed.hostname === 'residenza.company' ||
      parsed.hostname.endsWith('.residenza.company') ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    ) {
      return `/api/image-proxy?url=${encodeURIComponent(resolved)}`;
    }
    return resolved;
  } catch {
    return resolved;
  }
}

function buildTransactionBadgeText(property: PortalProperty): string {
  if (property.transaction_type === 'rent') {
    const period = property.rental_period
      ? RENTAL_PERIOD_LABELS[property.rental_period]
      : '';
    return period ? `إيجار ${period}` : TRANSACTION_LABELS.rent;
  }
  if (property.payment_method) {
    return PAYMENT_METHOD_LABELS[property.payment_method];
  }
  return TRANSACTION_LABELS.sale;
}

interface PosterCanvasProps {
  property: PortalProperty;
  format: PosterFormat;
  company?: PosterCompanyInfo | null;
  imageSrc: string | null;
  companyLogoSrc: string | null;
}

function PosterCanvas({
  property,
  format,
  company,
  imageSrc,
  companyLogoSrc,
}: PosterCanvasProps) {
  const isStory = format === 'story';
  const width = 1080;
  const height = isStory ? 1920 : 1080;

  const areaName = property.location?.name_ar || 'محافظة سوهاج';
  const propertyUrl = `https://residenza.company/properties/${property.slug}`;
  const transactionLabel = buildTransactionBadgeText(property);

  const specPills: string[] = [];
  if (property.area_sqm) {
    specPills.push(formatAreaSqm(property.area_sqm));
  }
  if (property.bedrooms !== null && property.bedrooms !== undefined && property.bedrooms > 0) {
    specPills.push(`${property.bedrooms} غرف`);
  }
  if (property.bathrooms !== null && property.bathrooms !== undefined && property.bathrooms > 0) {
    specPills.push(`${property.bathrooms} حمام`);
  }
  if (property.floor_level !== null && property.floor_level !== undefined) {
    specPills.push(property.floor_level === 0 ? 'الدور الأرضي' : `الدور ${property.floor_level}`);
  }
  if (property.finishing_type) {
    specPills.push(FINISHING_TYPE_LABELS[property.finishing_type]);
  }

  return (
    <div
      dir="rtl"
      style={{
        width: `${width}px`,
        height: `${height}px`,
        fontFamily: 'var(--font-cairo), Cairo, system-ui, sans-serif',
        backgroundColor: '#FAF7F2',
      }}
      className="relative flex flex-col justify-between overflow-hidden text-[#403E3D] select-none"
    >
      {/* Subtle Luxury Geometric Corner Accents */}
      <svg
        aria-hidden="true"
        viewBox="0 0 280 280"
        className="pointer-events-none absolute start-0 top-0 h-[260px] w-[260px] opacity-25"
      >
        <circle cx="0" cy="0" r="220" fill="none" stroke="#CEB38F" strokeWidth="1.5" />
        <circle cx="0" cy="0" r="165" fill="none" stroke="#9F7753" strokeWidth="1" strokeDasharray="6 6" />
        <circle cx="0" cy="0" r="110" fill="none" stroke="#CEB38F" strokeWidth="1.5" />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 280 280"
        className="pointer-events-none absolute end-0 top-0 h-[260px] w-[260px] opacity-25"
      >
        <circle cx="280" cy="0" r="220" fill="none" stroke="#CEB38F" strokeWidth="1.5" />
        <circle cx="280" cy="0" r="165" fill="none" stroke="#9F7753" strokeWidth="1" strokeDasharray="6 6" />
        <circle cx="280" cy="0" r="110" fill="none" stroke="#CEB38F" strokeWidth="1.5" />
      </svg>

      {/* Main Content Wrapper */}
      <div className={`relative z-10 flex flex-1 flex-col justify-between ${isStory ? 'px-14 pt-14 pb-10' : 'px-12 pt-8 pb-6'}`}>
        {/* Top Header */}
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/residenza-logo.svg"
            alt="RESIDENZA"
            crossOrigin="anonymous"
            className={isStory ? 'h-16 w-auto' : 'h-12 w-auto'}
          />
          <p className={`mt-2 font-bold tracking-wide text-[#9F7753] ${isStory ? 'text-2xl' : 'text-lg'}`}>
            منصة العقارات الأولى في سوهاج
          </p>
        </div>

        {/* Hero Property Card */}
        <div
          className={`relative overflow-hidden rounded-3xl border-2 border-[#CEB38F] bg-[#F3EAD8] shadow-ambient ${
            isStory ? 'my-8 h-[760px]' : 'my-4 h-[380px]'
          }`}
        >
          {imageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageSrc}
              alt={property.title_ar}
              crossOrigin="anonymous"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#F3EAD8] to-[#E6D5B8] text-[#9F7753]">
              <span className="text-3xl font-extrabold">ريزيدنزا العقارية</span>
              <span className="text-lg font-semibold text-[#5C5855]">{areaName}</span>
            </div>
          )}

          {/* Top-right (start in RTL) Verified Green Seal */}
          <div className="absolute start-6 top-6 inline-flex items-center gap-2 rounded-full border-2 border-[#CEB38F] bg-[#136F48] px-5 py-2 text-lg font-extrabold text-white shadow-lg">
            <span>✓</span>
            <span>عقار معتمد</span>
          </div>

          {/* Bottom-right (start in RTL) Bronze Area Ribbon */}
          <div className="absolute bottom-6 start-6 rounded-2xl border border-[#CEB38F]/70 bg-[#9F7753] px-6 py-2.5 text-xl font-extrabold text-white shadow-lg">
            {areaName}
          </div>
        </div>

        {/* Title & Specs */}
        <div className={isStory ? 'space-y-6' : 'space-y-3'}>
          <h2
            className={`line-clamp-2 font-extrabold leading-snug text-[#403E3D] ${
              isStory ? 'text-[42px]' : 'text-[30px]'
            }`}
          >
            {property.title_ar}
          </h2>

          {specPills.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5">
              {specPills.map((spec, idx) => (
                <span
                  key={`${spec}-${idx}`}
                  className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#CEB38F]/80 bg-white font-bold text-[#403E3D] tabular-nums-west ${
                    isStory ? 'px-5 py-2.5 text-xl' : 'px-4 py-1.5 text-base'
                  }`}
                >
                  {spec}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Price & Advertiser Row */}
        <div className={`flex items-center justify-between gap-6 ${isStory ? 'mt-8' : 'mt-4'}`}>
          {/* Advertiser Info (Start / Right in RTL) */}
          <div className="flex items-center gap-4">
            {companyLogoSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={companyLogoSrc}
                alt={company?.name || 'الشركة'}
                crossOrigin="anonymous"
                className={`${isStory ? 'h-20 w-20' : 'h-14 w-14'} rounded-2xl border border-[#CEB38F] bg-white object-cover p-1`}
              />
            ) : (
              <div
                className={`${
                  isStory ? 'h-20 w-20 text-2xl' : 'h-14 w-14 text-lg'
                } flex items-center justify-center rounded-2xl border border-[#CEB38F] bg-[#F3EAD8] font-extrabold text-[#9F7753]`}
              >
                R
              </div>
            )}
            <div>
              <span className={`block font-semibold text-[#7D7772] ${isStory ? 'text-lg' : 'text-sm'}`}>
                {company?.name ? 'مقدم من شركة' : 'جهة الإعلان'}
              </span>
              <span className={`block font-extrabold text-[#403E3D] ${isStory ? 'text-2xl' : 'text-lg'}`}>
                {company?.name || 'معلن مباشر عبر ريزيدنزا'}
              </span>
            </div>
          </div>

          {/* Metallic Bronze Price Badge (End / Left in RTL) */}
          <div
            style={{
              backgroundImage: 'linear-gradient(135deg, #9F7753 0%, #8A6346 100%)',
            }}
            className={`rounded-3xl border border-[#CEB38F] text-white shadow-lg tabular-nums-west ${
              isStory ? 'px-9 py-5' : 'px-7 py-3.5'
            }`}
          >
            <span className={`block font-bold text-[#F3EAD8] ${isStory ? 'text-lg' : 'text-sm'}`}>
              {transactionLabel}
            </span>
            <span className={`mt-0.5 block font-extrabold ${isStory ? 'text-[42px]' : 'text-[30px]'}`}>
              {formatPriceEgp(property.price_egp)}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Charcoal Footer */}
      <div
        className={`relative z-10 flex items-center justify-between bg-[#403E3D] text-[#FAF7F2] ${
          isStory ? 'px-14 py-9' : 'px-12 py-5'
        }`}
      >
        {/* Right side (start in RTL): Scannable QR Box */}
        <div className="flex items-center gap-5">
          <div className="rounded-2xl bg-white p-2.5 shadow-md">
            <QRCodeSVG
              value={propertyUrl}
              size={isStory ? 116 : 84}
              bgColor="#FFFFFF"
              fgColor="#403E3D"
              level="M"
            />
          </div>
          <div>
            <p className={`font-extrabold text-white ${isStory ? 'text-2xl' : 'text-lg'}`}>
              امسح الكود لمعاينة الصور والتفاصيل
            </p>
            <p className={`mt-1 font-mono font-semibold text-[#CEB38F] tabular-nums-west ${isStory ? 'text-lg' : 'text-sm'}`}>
              {property.reference_code}
            </p>
          </div>
        </div>

        {/* Left side (end in RTL): Brand Domain */}
        <div className="text-end">
          <span
            dir="ltr"
            className={`block font-extrabold tracking-wide text-[#CEB38F] ${
              isStory ? 'text-3xl' : 'text-2xl'
            }`}
          >
            residenza.company
          </span>
        </div>
      </div>
    </div>
  );
}

export function PropertyPosterModal({
  property,
  company,
  onClose,
}: PropertyPosterModalProps) {
  const [format, setFormat] = useState<PosterFormat>('story');
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const primaryImage = useMemo(() => {
    if (!property?.images || property.images.length === 0) return null;
    const found =
      property.images.find((img) => img.is_primary) ?? property.images[0];
    return toSafePosterImageSrc(found?.url || found?.file_path);
  }, [property]);

  const companyLogoSrc = useMemo(
    () => toSafePosterImageSrc(company?.logo_url),
    [company]
  );

  if (!property) return null;

  const isStory = format === 'story';
  const previewScale = isStory ? 0.27 : 0.42;
  const previewWidth = 1080 * previewScale;
  const previewHeight = (isStory ? 1920 : 1080) * previewScale;

  const handleDownload = async () => {
    if (!exportRef.current) return;
    setIsExporting(true);
    setExportError(null);

    try {
      const dataUrl = await toPng(exportRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#FAF7F2',
      });

      const link = document.createElement('a');
      link.download = `residenza-${property.reference_code || property.slug}-${format}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      setExportError(
        'تعذر تصدير البوستر كصورة عالية الدقة. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="تحميل بوستر للنشر"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#131E26]/70 p-4 backdrop-blur-xs"
    >
      <div className="relative flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#CEB38F]/50 bg-white shadow-ambient-lg">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3EAD8] bg-[#FAF7F2] px-6 py-4">
          <div>
            <h3 className="text-lg font-extrabold text-[#403E3D]">
              مولّد بوسترات السوشيال ميديا الفاخرة
            </h3>
            <p className="text-xs text-[#5C5855]">
              صمّم وحمّل بوستر جاهز للنشر بدقة عالية مع QR Code مباشر للعقار
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full border border-[#CEB38F]/60 bg-white px-4 py-1.5 text-xs font-bold text-[#403E3D] transition hover:bg-[#F3EAD8]"
          >
            إغلاق ✕
          </button>
        </div>

        {/* Format Switcher */}
        <div className="flex flex-wrap items-center justify-center gap-3 border-b border-[#F3EAD8] bg-white px-6 py-3.5">
          <button
            type="button"
            onClick={() => setFormat('story')}
            className={`cursor-pointer rounded-full px-5 py-2 text-xs font-extrabold transition ${
              format === 'story'
                ? 'bg-[#403E3D] text-[#FAF7F2] shadow-xs'
                : 'bg-[#FAF7F2] text-[#403E3D] hover:bg-[#F3EAD8]'
            }`}
          >
            ستوري واتساب / إنستجرام (1080×1920)
          </button>
          <button
            type="button"
            onClick={() => setFormat('square')}
            className={`cursor-pointer rounded-full px-5 py-2 text-xs font-extrabold transition ${
              format === 'square'
                ? 'bg-[#403E3D] text-[#FAF7F2] shadow-xs'
                : 'bg-[#FAF7F2] text-[#403E3D] hover:bg-[#F3EAD8]'
            }`}
          >
            بوست فيسبوك / مربع (1080×1080)
          </button>
        </div>

        {/* Scaled Live Preview */}
        <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto bg-[#F3EAD8]/45 p-6">
          <div
            style={{
              width: `${previewWidth}px`,
              height: `${previewHeight}px`,
            }}
            className="relative overflow-hidden rounded-2xl border border-[#CEB38F]/60 shadow-ambient-lg"
          >
            <div
              style={{
                transform: `scale(${previewScale})`,
                transformOrigin: 'top right',
              }}
            >
              <PosterCanvas
                property={property}
                format={format}
                company={company}
                imageSrc={primaryImage}
                companyLogoSrc={companyLogoSrc}
              />
            </div>
          </div>

          {exportError && (
            <p className="mt-4 rounded-xl bg-red-50 px-4 py-2 text-xs font-bold text-red-700">
              {exportError}
            </p>
          )}
        </div>

        {/* Off-screen 1:1 High-Res Export Node */}
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            top: '-10000px',
            insetInlineStart: '-10000px',
            pointerEvents: 'none',
          }}
        >
          <div ref={exportRef}>
            <PosterCanvas
              property={property}
              format={format}
              company={company}
              imageSrc={primaryImage}
              companyLogoSrc={companyLogoSrc}
            />
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3EAD8] bg-[#FAF7F2] px-6 py-4">
          <span className="text-xs font-semibold text-[#5C5855] tabular-nums-west">
            الدقة عند التحميل: {isStory ? '2160×3840' : '2160×2160'} PNG
          </span>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleDownload()}
            className="cursor-pointer rounded-full bg-[#9F7753] px-7 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#8A6346] disabled:opacity-60"
          >
            {isExporting ? 'جاري تجهيز البوستر...' : 'تحميل البوستر بدقة عالية (PNG)'}
          </button>
        </div>
      </div>
    </div>
  );
}
