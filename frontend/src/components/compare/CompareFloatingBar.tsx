'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  MAX_COMPARE_ITEMS,
  useCompare,
} from '@/context/CompareContext';

export function CompareFloatingBar() {
  const pathname = usePathname();
  const {
    items,
    removeFromCompare,
    clearCompare,
    toastMessage,
    dismissToast,
  } = useCompare();

  const isHiddenRoute =
    pathname === '/compare' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/portal') ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/companies');

  const isPropertyDetailRoute =
    pathname.startsWith('/properties/') && pathname !== '/properties';

  if (isHiddenRoute && !toastMessage) {
    return null;
  }

  if (items.length === 0 && !toastMessage) {
    return null;
  }

  const compareHref = `/compare?ids=${items
    .map((i) => encodeURIComponent(i.slug))
    .join(',')}`;

  return (
    <div
      className={`pointer-events-none fixed inset-x-3 z-50 flex flex-col items-center gap-2 sm:inset-x-4 ${
        isPropertyDetailRoute ? 'bottom-20 md:bottom-4' : 'bottom-4'
      }`}
    >
      {/* Max-3 Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="motion-sheet-up pointer-events-auto flex items-center gap-3 rounded-full border border-[#B08D57]/60 bg-[#2B2B2B] px-5 py-2.5 text-xs font-bold text-[#F8F6F2] shadow-ambient-lg"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="إغلاق التنبيه"
            className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-white/15 text-[11px] text-white transition hover:bg-white/25"
          >
            ×
          </button>
        </div>
      )}

      {/* Floating Compare Tray */}
      {!isHiddenRoute && items.length > 0 && (
        <div
          aria-label="شريط مقارنة العقارات"
          className="motion-sheet-up pointer-events-auto w-full max-w-4xl rounded-full border border-[#CEB38F]/60 bg-white/95 px-3 py-1.5 shadow-ambient-lg backdrop-blur-md sm:rounded-3xl sm:px-5 sm:py-3.5"
        >
          {/* Compact Single-Row Mobile Bar (<= 56px height) */}
          <div className="flex h-10 items-center justify-between gap-2 sm:hidden">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex h-7 shrink-0 items-center rounded-full bg-[#F3EAD8] px-2.5 text-[11px] font-extrabold text-[#403E3D] tabular-nums-west">
                {items.length}/{MAX_COMPARE_ITEMS} للمقارنة
              </span>
              <button
                type="button"
                onClick={clearCompare}
                aria-label="مسح قائمة المقارنة"
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FAF7F2] text-xs font-bold text-[#5C5855] transition hover:bg-red-50 hover:text-red-700"
              >
                ×
              </button>
            </div>

            <Link
              href={compareHref}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-[#B08D57] px-4 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#9F7753] active:scale-[0.98]"
            >
              <span>قارن الآن</span>
              <span aria-hidden="true">&#8592;</span>
            </Link>
          </div>

          {/* Full Desktop / Tablet Tray */}
          <div className="hidden sm:flex sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            {/* Selected Property Mini Chips */}
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto sm:flex-1">
              {items.map((item) => (
                <div
                  key={item.slug}
                  className="flex shrink-0 items-center gap-2 rounded-2xl border border-[#EFE7DA] bg-[#F8F6F2] py-1.5 pe-2 ps-1.5"
                >
                  <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-[#EFE7DA]">
                    {item.thumbnail_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.thumbnail_url}
                        alt={item.title_ar}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[9px] font-bold text-[#B08D57]">
                        ريزيدنزا
                      </div>
                    )}
                  </div>
                  <span className="max-w-[150px] truncate text-xs font-bold text-[#2B2B2B]">
                    {item.title_ar}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFromCompare(item.slug)}
                    aria-label={`إزالة ${item.title_ar} من المقارنة`}
                    className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-xs font-bold text-[#5C5855] transition hover:bg-red-600 hover:text-white"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="flex shrink-0 items-center justify-end gap-2">
              <button
                type="button"
                onClick={clearCompare}
                className="cursor-pointer rounded-full border border-[#2B2B2B]/15 bg-[#F8F6F2] px-3.5 py-2 text-xs font-bold text-[#5C5855] transition hover:bg-[#EFE7DA] hover:text-[#2B2B2B]"
              >
                مسح الكل
              </button>
              <Link
                href={compareHref}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#B08D57] px-5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#9F7753] active:scale-[0.98] tabular-nums-west"
              >
                <span>
                  قارن الآن ({items.length}/{MAX_COMPARE_ITEMS})
                </span>
                <span aria-hidden="true">&#8592;</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
