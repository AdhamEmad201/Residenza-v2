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
    pathname.startsWith('/admin') ||
    pathname.startsWith('/portal') ||
    pathname.startsWith('/dashboard');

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
          className="motion-sheet-up pointer-events-auto w-full max-w-4xl rounded-3xl border border-[#CEB38F]/60 bg-white/95 p-3 shadow-ambient-lg backdrop-blur-md sm:px-5 sm:py-3.5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Selected Property Mini Chips */}
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 sm:flex-1 sm:pb-0">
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
                  <span className="max-w-[115px] truncate text-xs font-bold text-[#2B2B2B] sm:max-w-[150px]">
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
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#EFE7DA] pt-2 sm:justify-end sm:border-t-0 sm:pt-0">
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
