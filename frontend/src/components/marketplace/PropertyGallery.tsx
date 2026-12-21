'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import type { PropertyImage, PropertyVideo } from '@/types/api';
import { BACKEND_URL } from '@/lib/api/client';

export interface PropertyGalleryProps {
  images?: PropertyImage[];
  videos?: PropertyVideo[];
  title: string;
  referenceCode: string;
}

type GalleryMediaItem =
  | { type: 'image'; key: string; url: string }
  | { type: 'video'; key: string; url: string; posterUrl?: string };

function resolveFullImageUrl(img: PropertyImage): string {
  if (img.url) {
    return img.url.startsWith('http')
      ? img.url
      : `${BACKEND_URL}${img.url.startsWith('/') ? img.url : `/${img.url}`}`;
  }
  return `${BACKEND_URL}/storage/${img.file_path.replace(/^\/+/, '')}`;
}

function resolveFullVideoUrl(vid: PropertyVideo): string {
  if (vid.url) {
    return vid.url.startsWith('http')
      ? vid.url
      : `${BACKEND_URL}${vid.url.startsWith('/') ? vid.url : `/${vid.url}`}`;
  }
  return `${BACKEND_URL}/storage/${vid.path.replace(/^\/+/, '')}`;
}

export function PropertyGallery({
  images = [],
  videos = [],
  title,
  referenceCode,
}: PropertyGalleryProps) {
  const sortedImages = [...images].sort((a, b) => {
    if (a.is_primary && !b.is_primary) return -1;
    if (!a.is_primary && b.is_primary) return 1;
    return a.sort_order - b.sort_order;
  });

  const imageUrls = sortedImages.map(resolveFullImageUrl);
  const firstPropertyImageUrl = imageUrls[0];

  const mediaItems: GalleryMediaItem[] = [
    ...imageUrls.map((url, idx) => ({
      type: 'image' as const,
      key: `img-${idx}-${url}`,
      url,
    })),
    ...videos.map((vid, idx) => ({
      type: 'video' as const,
      key: `vid-${vid.id || idx}`,
      url: resolveFullVideoUrl(vid),
      posterUrl: vid.thumbnail_url || firstPropertyImageUrl,
    })),
  ];

  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const total = mediaItems.length;

  const handleNext = useCallback(() => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  const handlePrev = useCallback(() => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  useEffect(() => {
    if (!lightboxOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxOpen(false);
      } else if (event.key === 'ArrowLeft') {
        handleNext();
      } else if (event.key === 'ArrowRight') {
        handlePrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, handleNext, handlePrev]);

  const currentItem = mediaItems[activeIndex] || mediaItems[0];

  if (mediaItems.length === 0) {
    return (
      <div className="flex aspect-16/9 w-full flex-col items-center justify-center gap-3 rounded-3xl border border-[#CEB38F]/50 bg-[#F3EAD8]/60 p-8 text-center shadow-ambient">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="h-12 w-12 text-[#9F7753]"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
          />
        </svg>
        <p className="text-sm font-bold text-[#403E3D]">
          لا توجد صور مرفوعة لهذا العقار حتى الآن
        </p>
        <span className="font-mono text-xs font-semibold text-[#7D7772] tabular-nums-west">
          {referenceCode}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Rounded-3xl Living Luxury Main Gallery Stage */}
      <div className="bg-nile-luxury relative overflow-hidden rounded-3xl shadow-ambient-lg">
        {currentItem.type === 'video' ? (
          <div className="relative h-64 w-full bg-black sm:h-96 lg:h-auto lg:aspect-16/9">
            <video
              key={currentItem.url}
              src={currentItem.url}
              controls
              playsInline
              preload="none"
              poster={currentItem.posterUrl}
              className="h-full w-full object-contain"
            />
            <span className="pointer-events-none absolute start-5 top-4 inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A]/85 px-3.5 py-1 text-xs font-bold text-[#FAF7F2] backdrop-blur-sm">
              <Play className="h-3 w-3 fill-[#B08D57] text-[#B08D57]" aria-hidden="true" />
              <span>فيديو الوحدة · {referenceCode}</span>
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="تكبير صورة العقار في وضع ملء الشاشة"
            className="group relative block h-64 w-full cursor-zoom-in overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9F7753] sm:h-96 lg:h-auto lg:aspect-16/9"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={currentItem.url}
              src={currentItem.url}
              alt={`${title} - صورة ${activeIndex + 1}`}
              fetchPriority={activeIndex === 0 ? 'high' : 'auto'}
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            />

            <div className="bg-card-scrim pointer-events-none absolute inset-0" />

            {/* Floating Counter & Expand Pills */}
            <div className="absolute inset-x-5 bottom-5 flex items-center justify-between gap-3">
              <span className="rounded-full bg-white/95 px-4 py-1.5 text-xs font-bold text-[#131E26] shadow-sm tabular-nums-west">
                وسائط {activeIndex + 1} من {total} · {referenceCode}
              </span>
              <span className="rounded-full bg-[#131E26]/88 px-4 py-1.5 text-xs font-bold text-[#E5C378]">
                تكبير العرض الفاخر
              </span>
            </div>
          </button>
        )}

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="السابق"
              className="absolute start-4 top-1/2 -translate-y-1/2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#131E26] shadow-md transition-colors hover:bg-[#131E26] hover:text-white active:scale-95"
            >
              &#8594;
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="التالي"
              className="absolute end-4 top-1/2 -translate-y-1/2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#131E26] shadow-md transition-colors hover:bg-[#131E26] hover:text-white active:scale-95"
            >
              &#8592;
            </button>
          </>
        )}
      </div>

      {/* Rounded-2xl Thumbnails Strip (Photos + Videos with Play Badge) */}
      {total > 1 && (
        <div className="flex items-center gap-3 overflow-x-auto pb-1">
          {mediaItems.map((item, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={
                  item.type === 'video'
                    ? `تشغيل فيديو العقار رقم ${idx + 1}`
                    : `عرض الصورة رقم ${idx + 1}`
                }
                aria-current={isSelected ? 'true' : undefined}
                className={`relative h-20 w-32 shrink-0 cursor-pointer overflow-hidden rounded-2xl bg-[#1A1A1A] transition-opacity duration-200 ${
                  isSelected
                    ? 'ring-2 ring-[#C59B4E] scale-[1.02] shadow-sm'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                {item.type === 'video' ? (
                  <>
                    {item.posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.posterUrl}
                        alt={`${title} فيديو`}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover opacity-70"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#2B2B2B] to-[#1A1A1A]" />
                    )}
                    <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#B08D57] text-white shadow-md">
                        <Play className="h-4 w-4 fill-white ms-0.5" aria-hidden="true" />
                      </span>
                    </span>
                    <span className="absolute bottom-1.5 start-1.5 rounded-full bg-black/75 px-2 py-0.5 text-[9px] font-bold text-white">
                      فيديو
                    </span>
                  </>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.url}
                    alt={`${title} مصغرة ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Accessible Lightbox Modal (for Images) */}
      {lightboxOpen && currentItem.type === 'image' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="عارض صور العقار"
          className="motion-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#232221]/95 p-4 backdrop-blur-md"
        >
          <div className="motion-modal-panel relative flex max-h-full w-full max-w-5xl flex-col items-center">
            <div className="mb-4 flex w-full items-center justify-between text-white">
              <div className="text-xs font-bold tabular-nums-west">
                <span>{title}</span>
                <span className="mx-2 text-[#CEB38F]">•</span>
                <span>
                  {activeIndex + 1} / {total}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="cursor-pointer rounded-full bg-white/15 px-5 py-2 text-xs font-bold text-white transition hover:bg-white/25"
              >
                إغلاق (Esc)
              </button>
            </div>

            <div className="relative flex max-h-[80vh] w-full items-center justify-center overflow-hidden rounded-3xl bg-black/50 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentItem.url}
                alt={`${title} - عرض كامل ${activeIndex + 1}`}
                decoding="async"
                className="max-h-[78vh] w-auto rounded-2xl object-contain"
              />
              {total > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="السابق"
                    className="absolute start-4 top-1/2 -translate-y-1/2 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#403E3D] shadow-lg transition hover:bg-[#9F7753] hover:text-white"
                  >
                    &#8594;
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="التالي"
                    className="absolute end-4 top-1/2 -translate-y-1/2 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#403E3D] shadow-lg transition hover:bg-[#9F7753] hover:text-white"
                  >
                    &#8592;
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
