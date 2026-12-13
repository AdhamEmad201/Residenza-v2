'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { QRCodeSVG } from 'qrcode.react';
import type { AdminProperty, PortalProperty, PublicProperty } from '@/types/api';
import {
  FINISHING_TYPE_LABELS,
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

export type PosterPropertyInput = PortalProperty | PublicProperty | AdminProperty;

export interface PropertyPosterModalProps {
  property: PosterPropertyInput | null;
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

interface PosterCanvasProps {
  property: PosterPropertyInput;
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

  const isRent = property.transaction_type === 'rent';
  const paymentMode =
    property.payment_option ||
    (property.payment_method === 'installment'
      ? 'installments'
      : property.payment_method === 'cash_or_installment'
        ? 'both'
        : 'cash');

  const priceNum = Number(property.price_egp);
  const instPriceNum =
    property.installment_price_egp !== null && property.installment_price_egp !== undefined
      ? Number(property.installment_price_egp)
      : paymentMode === 'installments'
        ? priceNum
        : null;

  const showCashBox =
    (isRent || paymentMode === 'cash' || paymentMode === 'both') &&
    !Number.isNaN(priceNum) &&
    priceNum > 0;

  const showInstallmentBox =
    !isRent &&
    (paymentMode === 'installments' || paymentMode === 'both') &&
    instPriceNum !== null &&
    !Number.isNaN(instPriceNum) &&
    instPriceNum > 0;

  const installmentItems: Array<{ label: string; value: string; subLabel?: string }> = [];
  if (!isRent && (paymentMode === 'installments' || paymentMode === 'both')) {
    if (
      property.down_payment_egp !== null &&
      property.down_payment_egp !== undefined &&
      !Number.isNaN(Number(property.down_payment_egp))
    ) {
      const dp = Number(property.down_payment_egp);
      installmentItems.push({
        label: 'المقدم',
        value: dp === 0 ? 'بدون مقدم' : formatPriceEgp(dp),
      });
    }

    const hasYears = Boolean(property.installment_years && property.installment_years > 0);
    const hasMonths = Boolean(
      property.installment_period_months && property.installment_period_months > 0
    );

    if (hasYears || hasMonths) {
      installmentItems.push({
        label: 'مدة الأقساط',
        value: hasYears
          ? `${property.installment_years} سنوات`
          : `${property.installment_period_months} شهر`,
      });
    }

    if (showInstallmentBox && instPriceNum !== null && instPriceNum > 0 && (hasYears || hasMonths)) {
      const freq = property.installment_frequency || 'monthly';
      const periodsPerYear = freq === 'quarterly' ? 4 : freq === 'semi_annual' ? 2 : 12;
      const freqLabel =
        freq === 'quarterly' ? 'ربع سنوي' : freq === 'semi_annual' ? 'نصف سنوي' : 'شهرياً';
      const totalPeriods = hasYears
        ? (property.installment_years as number) * periodsPerYear
        : Math.max(
            1,
            Math.round(((property.installment_period_months as number) / 12) * periodsPerYear)
          );
      const downPayment = Number(property.down_payment_egp ?? 0);
      const periodicAmount =
        totalPeriods > 0 ? Math.round((instPriceNum - downPayment) / totalPeriods) : 0;

      if (periodicAmount > 0) {
        installmentItems.push({
          label: 'قيمة القسط',
          value: formatPriceEgp(periodicAmount),
          subLabel: freqLabel,
        });
      }
    }
  }

  const installmentGridCols =
    installmentItems.length === 1
      ? 'grid-cols-1'
      : installmentItems.length === 2
        ? 'grid-cols-2'
        : 'grid-cols-3';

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
            isStory
              ? installmentItems.length > 0
                ? 'my-6 h-[680px]'
                : 'my-8 h-[760px]'
              : installmentItems.length > 0
                ? 'my-3 h-[300px]'
                : 'my-4 h-[380px]'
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

        {/* Price Boxes + Advertiser + Conditional Installment Strip */}
        <div className={isStory ? 'mt-6 space-y-4' : 'mt-3 space-y-2.5'}>
          {/* Conditional Price Boxes */}
          {(showCashBox || showInstallmentBox) && (
            <div
              className={`grid gap-3 ${
                showCashBox && showInstallmentBox ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {showCashBox && (
                <div
                  className={`rounded-3xl border border-[#CEB38F] bg-[#403E3D] text-[#FAF7F2] shadow-lg tabular-nums-west ${
                    isStory ? 'px-7 py-4' : 'px-5 py-3'
                  }`}
                >
                  <span className={`block font-bold text-[#CEB38F] ${isStory ? 'text-lg' : 'text-xs'}`}>
                    {isRent
                      ? property.rental_period
                        ? `إيجار ${RENTAL_PERIOD_LABELS[property.rental_period]}`
                        : TRANSACTION_LABELS.rent
                      : 'سعر الكاش'}
                  </span>
                  <span className={`mt-0.5 block font-extrabold text-white ${isStory ? 'text-[36px]' : 'text-[26px]'}`}>
                    {formatPriceEgp(priceNum)}
                  </span>
                </div>
              )}

              {showInstallmentBox && instPriceNum !== null && (
                <div
                  style={{
                    backgroundImage: 'linear-gradient(135deg, #9F7753 0%, #8A6346 100%)',
                  }}
                  className={`rounded-3xl border border-[#CEB38F] text-white shadow-lg tabular-nums-west ${
                    isStory ? 'px-7 py-4' : 'px-5 py-3'
                  }`}
                >
                  <span className={`block font-bold text-[#F3EAD8] ${isStory ? 'text-lg' : 'text-xs'}`}>
                    إجمالي التقسيط
                  </span>
                  <span className={`mt-0.5 block font-extrabold ${isStory ? 'text-[36px]' : 'text-[26px]'}`}>
                    {formatPriceEgp(instPriceNum)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Conditional Installment Details Strip (Only present fields) */}
          {installmentItems.length > 0 && (
            <div
              className={`grid ${installmentGridCols} gap-2.5 rounded-2xl border border-[#CEB38F]/70 bg-white ${
                isStory ? 'p-4' : 'p-3'
              } tabular-nums-west`}
            >
              {installmentItems.map((item) => (
                <div
                  key={item.label}
                  className={`rounded-xl bg-[#FAF7F2] text-center ${isStory ? 'px-3 py-3' : 'px-2 py-2'}`}
                >
                  <span className={`block font-bold text-[#7D7772] ${isStory ? 'text-base' : 'text-xs'}`}>
                    {item.label}
                  </span>
                  <span className={`mt-0.5 block font-extrabold text-[#403E3D] ${isStory ? 'text-2xl' : 'text-base'}`}>
                    {item.value}
                  </span>
                  {item.subLabel && (
                    <span className={`block font-bold text-[#9F7753] ${isStory ? 'text-sm' : 'text-[11px]'}`}>
                      {item.subLabel}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Advertiser Info Row */}
          <div className="flex items-center gap-3 pt-1">
            {companyLogoSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={companyLogoSrc}
                alt={company?.name || 'الشركة'}
                crossOrigin="anonymous"
                className={`${isStory ? 'h-16 w-16' : 'h-12 w-12'} rounded-2xl border border-[#CEB38F] bg-white object-cover p-1`}
              />
            ) : (
              <div
                className={`${
                  isStory ? 'h-16 w-16 text-xl' : 'h-12 w-12 text-base'
                } flex items-center justify-center rounded-2xl border border-[#CEB38F] bg-[#F3EAD8] font-extrabold text-[#9F7753]`}
              >
                R
              </div>
            )}
            <div>
              <span className={`block font-semibold text-[#7D7772] ${isStory ? 'text-base' : 'text-xs'}`}>
                {property.is_platform_managed
                  ? 'إعلان رسمي معتمد'
                  : company?.name
                    ? 'مقدم من شركة'
                    : 'جهة الإعلان'}
              </span>
              <span className={`block font-extrabold text-[#403E3D] ${isStory ? 'text-xl' : 'text-base'}`}>
                {property.is_platform_managed
                  ? `${property.publisher_name || 'إدارة منصة RESIDENZA'} ✔`
                  : company?.name || 'معلن مباشر عبر ريزيدنزا'}
              </span>
            </div>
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

  useEffect(() => {
    if (!property) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [property, onClose]);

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
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="motion-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#131E26]/70 p-4 backdrop-blur-xs"
    >
      <div className="motion-modal-panel relative flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#CEB38F]/50 bg-white shadow-ambient-lg">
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
