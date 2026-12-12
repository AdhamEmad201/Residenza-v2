'use client';

import React from 'react';
import Link from 'next/link';
import { Container } from '@/components/layout/Container';
import { useFavorites } from '@/context/FavoritesContext';
import { formatAreaSqm, formatDateAr, formatPriceEgp } from '@/lib/utils/format';
import { TRANSACTION_LABELS } from '@/lib/api/public';
import { EmptyState } from '@/components/ui/EmptyState';

export default function FavoritesPage() {
  const { items, hydrated, removeFavorite, clearFavorites } = useFavorites();

  return (
    <div className="py-12 lg:py-20">
      <Container>
        <header className="mb-10 rounded-3xl bg-[#F3EDE2] p-8 sm:p-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-block rounded-full bg-white px-4 py-1 text-xs font-bold text-[#9F7753] shadow-2xs">
                قائمة اهتماماتك العقارية
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#131E26] sm:text-5xl">
                العقارات المحفوظة (المفضلة)
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#4A555E]">
                احتفظ بالوحدات السكنية والتجارية والأراضي التي تهمك في سوهاج وسوهاج الجديدة للرجوع إليها ومقارنتها في أي وقت.
              </p>
            </div>

            {hydrated && items.length > 0 && (
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#403E3D] tabular-nums-west">
                  {items.length} وحدة محفوظة
                </span>
                <button
                  type="button"
                  onClick={clearFavorites}
                  className="cursor-pointer rounded-full border border-red-200 bg-white px-4 py-2 text-xs font-bold text-red-700 transition hover:bg-red-50"
                >
                  مسح الكل
                </button>
              </div>
            )}
          </div>
        </header>

        {!hydrated ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-72 animate-pulse rounded-3xl bg-white p-4 shadow-ambient"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="قائمة المفضلة فارغة حالياً"
            description="اضغط على أيقونة القلب في أي بطاقة عقار أو على الخريطة لحفظ الوحدات المفضلة لديك والرجوع إليها بسهولة."
            actionLabel="استكشف عقارات سوهاج"
            actionHref="/properties"
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <article
                key={item.slug}
                className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[#131E26]/5 bg-white p-4 shadow-ambient transition-transform duration-300 hover:-translate-y-1"
              >
                <div>
                  <Link
                    href={`/properties/${item.slug}`}
                    className="relative block aspect-4/3 w-full overflow-hidden rounded-2xl bg-[#F3EAD8]"
                  >
                    {item.thumbnail_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.thumbnail_url}
                        alt={item.title_ar}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[#9F7753]">
                        RESIDENZA SOHAG
                      </div>
                    )}

                    <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                      {item.transaction_type && (
                        <span className="rounded-full bg-[#403E3D]/90 px-3 py-1 text-[11px] font-bold text-white">
                          {TRANSACTION_LABELS[item.transaction_type]}
                        </span>
                      )}
                      {item.reference_code && (
                        <span className="rounded-full bg-white/95 px-2.5 py-1 font-mono text-[10px] font-bold text-[#403E3D] tabular-nums-west">
                          {item.reference_code}
                        </span>
                      )}
                    </div>
                  </Link>

                  <div className="mt-4 space-y-2 px-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#9F7753]">
                        {item.category_name || 'وحدة عقارية'}
                      </span>
                      <span className="text-[#5C5855]">
                        {item.area_name || 'سوهاج'}
                      </span>
                    </div>

                    <h2 className="line-clamp-2 text-lg font-extrabold text-[#403E3D]">
                      <Link
                        href={`/properties/${item.slug}`}
                        className="transition hover:text-[#9F7753]"
                      >
                        {item.title_ar}
                      </Link>
                    </h2>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FAF7F2] px-3.5 py-2.5 tabular-nums-west">
                      <span className="text-sm font-extrabold text-[#131E26]">
                        {item.price_egp !== null && item.price_egp !== undefined
                          ? formatPriceEgp(item.price_egp)
                          : 'السعر عند التواصل'}
                      </span>
                      {item.area_sqm !== null && item.area_sqm !== undefined && (
                        <span className="rounded-full bg-[#F3EDE2] px-2.5 py-0.5 text-xs font-bold text-[#403E3D]">
                          {formatAreaSqm(item.area_sqm)}
                        </span>
                      )}
                    </div>

                    {item.added_at && (
                      <p className="text-[11px] text-[#7D7772] tabular-nums-west">
                        تم الحفظ: {formatDateAr(item.added_at)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EFE7DA] pt-3">
                  <Link
                    href={`/properties/${item.slug}`}
                    className="rounded-full bg-[#403E3D] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#9F7753]"
                  >
                    عرض التفاصيل &#8592;
                  </Link>
                  <button
                    type="button"
                    onClick={() => removeFavorite(item.id)}
                    className="cursor-pointer rounded-full bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100"
                  >
                    إزالة
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </Container>
    </div>
  );
}
