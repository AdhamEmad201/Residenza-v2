'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BarChart3,
  Calendar,
  ExternalLink,
  Globe,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { getAdminAnalyticsSummary } from '@/lib/api/admin';
import { ApiError } from '@/lib/api/client';
import type { AdminAnalyticsSummary } from '@/types/api';

type DatePreset = 'today' | '7d' | '30d' | 'custom';

function toDateInputValue(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

function getPresetRange(preset: Exclude<DatePreset, 'custom'>): {
  start: string;
  end: string;
} {
  const now = new Date();
  const end = toDateInputValue(now);
  const startDate = new Date(now);
  if (preset === '7d') {
    startDate.setDate(startDate.getDate() - 6);
  } else if (preset === '30d') {
    startDate.setDate(startDate.getDate() - 29);
  }
  return { start: toDateInputValue(startDate), end };
}

const SOURCE_LABELS: Record<string, string> = {
  direct: 'دخول مباشر',
  facebook: 'فيسبوك',
  google: 'بحث جوجل',
  whatsapp: 'واتساب',
  instagram: 'إنستجرام',
  x: 'إكس (تويتر)',
  youtube: 'يوتيوب',
  tiktok: 'تيك توك',
  linkedin: 'لينكدإن',
  bing: 'بينج',
};

function formatSourceLabel(source: string): string {
  return SOURCE_LABELS[source.toLowerCase()] || source;
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export default function AdminAnalyticsPage() {
  const initialRange = useMemo(() => getPresetRange('30d'), []);

  const [preset, setPreset] = useState<DatePreset>('30d');
  const [startDate, setStartDate] = useState(initialRange.start);
  const [endDate, setEndDate] = useState(initialRange.end);
  const [data, setData] = useState<AdminAnalyticsSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const loadAnalytics = useCallback(async (start: string, end: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await getAdminAnalyticsSummary({
        start_date: start,
        end_date: end,
      });
      setData(res.data ?? null);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'تعذر تحميل بيانات الزيارات والترافيك حالياً.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics(startDate, endDate);
  }, [loadAnalytics, startDate, endDate]);

  const handleSelectPreset = (nextPreset: Exclude<DatePreset, 'custom'>) => {
    const range = getPresetRange(nextPreset);
    setPreset(nextPreset);
    setStartDate(range.start);
    setEndDate(range.end);
  };

  const dailySeries = data?.daily_series ?? [];
  const maxViews = Math.max(1, ...dailySeries.map((d) => d.page_views));
  const totalDevices =
    (data?.device_breakdown.mobile ?? 0) +
    (data?.device_breakdown.desktop ?? 0) +
    (data?.device_breakdown.tablet ?? 0);

  const totalSourceViews = (data?.traffic_sources ?? []).reduce(
    (sum, s) => sum + s.page_views,
    0
  );

  return (
    <div className="space-y-6">
      {/* Header & Date Filter Bar */}
      <div className="rounded-3xl border border-[#EFE7DA] bg-white p-6 shadow-ambient">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#F3EAD8] text-[#9F7753]">
                <BarChart3 className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="text-xl font-extrabold text-[#2B2B2B]">
                الزيارات والترافيك (First-Party Analytics)
              </h2>
            </div>
            <p className="mt-1.5 text-xs text-[#5C5855]">
              تتبع مباشر لحركة الزوار المسجلين والزوار بدون تسجيل، أكثر الصفحات زيارة، مصادر الترافيك، وأنواع الأجهزة.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadAnalytics(startDate, endDate)}
            disabled={isLoading}
            className="inline-flex cursor-pointer items-center justify-center gap-2 self-start rounded-full border border-[#CEB38F]/60 bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-[#403E3D] transition hover:border-[#9F7753] hover:bg-white disabled:opacity-60 lg:self-auto"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>تحديث البيانات</span>
          </button>
        </div>

        {/* Presets + Custom Date Pickers */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#EFE7DA] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'today', label: 'اليوم' },
                { id: '7d', label: 'آخر 7 أيام' },
                { id: '30d', label: 'آخر 30 يوم' },
              ] as const
            ).map((item) => {
              const active = preset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectPreset(item.id)}
                  className={`cursor-pointer rounded-full px-4 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-[#2B2B2B] text-[#FAF7F2] shadow-sm'
                      : 'bg-[#FAF7F2] text-[#5C5855] hover:bg-[#EFE7DA] hover:text-[#2B2B2B]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-bold text-[#5C5855]">
              <Calendar className="h-3.5 w-3.5 text-[#9F7753]" aria-hidden="true" />
              <span>من تاريخ</span>
              <input
                type="date"
                value={startDate}
                max={endDate}
                onChange={(e) => {
                  setPreset('custom');
                  setStartDate(e.target.value);
                }}
                className="rounded-xl border border-[#EFE7DA] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#2B2B2B] outline-none focus:border-[#B08D57]"
              />
            </label>

            <label className="flex items-center gap-2 text-xs font-bold text-[#5C5855]">
              <span>إلى تاريخ</span>
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => {
                  setPreset('custom');
                  setEndDate(e.target.value);
                }}
                className="rounded-xl border border-[#EFE7DA] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#2B2B2B] outline-none focus:border-[#B08D57]"
              />
            </label>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-bold text-red-700"
        >
          {errorMessage}
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-3xl border border-[#EFE7DA] bg-white p-6 shadow-ambient tabular-nums-west">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#5C5855]">الزوار الفريدون</span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#F3EAD8] text-[#9F7753]">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-black text-[#2B2B2B]">
            {isLoading ? '—' : (data?.unique_visitors ?? 0).toLocaleString('en-US')}
          </p>
          <p className="mt-1 text-[11px] text-[#78828A]">
            أجهزة / أشخاص فريدون (كل جهاز يُحسب مرة واحدة)
          </p>
        </div>

        <div className="rounded-3xl border border-[#EFE7DA] bg-white p-6 shadow-ambient tabular-nums-west">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#5C5855]">إجمالي المشاهدات</span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#2B2B2B] text-[#FAF7F2]">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-black text-[#2B2B2B]">
            {isLoading ? '—' : (data?.total_page_views ?? 0).toLocaleString('en-US')}
          </p>
          <p className="mt-1 text-[11px] text-[#78828A]">
            مجموع الصفحات المفتوحة
            {!isLoading && data && data.unique_visitors > 0
              ? ` · بمعدل ${(data.total_page_views / data.unique_visitors).toFixed(1)} صفحة/زائر`
              : ''}
          </p>
        </div>

        <div className="rounded-3xl border border-[#EFE7DA] bg-white p-6 shadow-ambient tabular-nums-west">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#5C5855]">زوار بدون تسجيل</span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#FAF7F2] text-[#B08D57]">
              <UserX className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-black text-[#B08D57]">
            {isLoading ? '—' : (data?.anonymous_visitors ?? 0).toLocaleString('en-US')}
          </p>
          <p className="mt-1 text-[11px] text-[#78828A]">متصفحون جدد وزوار عامون</p>
        </div>

        <div className="rounded-3xl border border-[#EFE7DA] bg-white p-6 shadow-ambient tabular-nums-west">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#5C5855]">زوار مسجلون</span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#E8F6EF] text-[#136F48]">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-black text-[#136F48]">
            {isLoading ? '—' : (data?.logged_in_visitors ?? 0).toLocaleString('en-US')}
          </p>
          <p className="mt-1 text-[11px] text-[#78828A]">أعضاء وشركات مسجلون بالدخول</p>
        </div>
      </div>

      {/* Daily Traffic Chart */}
      <div className="rounded-3xl border border-[#EFE7DA] bg-white p-6 shadow-ambient">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-[#2B2B2B]">
              حركة الزيارات اليومية
            </h3>
            <p className="mt-0.5 text-xs text-[#78828A]">
              مقارنة يومية بين إجمالي المشاهدات والزوار الفريدين خلال الفترة المحددة
            </p>
          </div>

          <div className="flex items-center gap-4 text-[11px] font-bold text-[#5C5855]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#B08D57]" />
              المشاهدات
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#2B2B2B]" />
              الزوار الفريدون
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="mt-6 flex h-56 items-center justify-center rounded-2xl bg-[#FAF7F2]">
            <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#B08D57] border-t-transparent" />
          </div>
        ) : dailySeries.length === 0 ? (
          <div className="mt-6 flex h-48 items-center justify-center rounded-2xl bg-[#FAF7F2] text-xs font-bold text-[#78828A]">
            لا توجد بيانات زيارات خلال هذه الفترة بعد.
          </div>
        ) : (
          <div className="mt-6">
            {/* Active hovered summary strip */}
            <div className="mb-3 flex min-h-[28px] items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-1.5 text-xs tabular-nums-west">
              {hoveredIndex !== null && dailySeries[hoveredIndex] ? (
                <>
                  <span className="font-extrabold text-[#2B2B2B]">
                    تاريخ: {dailySeries[hoveredIndex].date}
                  </span>
                  <div className="flex items-center gap-4 font-bold">
                    <span className="text-[#9F7753]">
                      المشاهدات: {dailySeries[hoveredIndex].page_views.toLocaleString('en-US')}
                    </span>
                    <span className="text-[#2B2B2B]">
                      الزوار الفريدون: {dailySeries[hoveredIndex].unique_visitors.toLocaleString('en-US')}
                    </span>
                  </div>
                </>
              ) : (
                <span className="text-[#78828A]">
                  مرر المؤشر على أي عمود لعرض تفاصيل اليوم
                </span>
              )}
            </div>

            <div className="overflow-x-auto pb-2">
              <div
                className="flex h-52 items-end gap-1.5 border-b border-[#EFE7DA] px-2 pt-4"
                style={{ minWidth: dailySeries.length > 14 ? `${dailySeries.length * 28}px` : '100%' }}
              >
                {dailySeries.map((point, idx) => {
                  const viewsPct = Math.round((point.page_views / maxViews) * 100);
                  const visitorsPct = Math.round((point.unique_visitors / maxViews) * 100);
                  const isHovered = hoveredIndex === idx;
                  return (
                    <div
                      key={point.date}
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onMouseLeave={() => setHoveredIndex(null)}
                      className={`group flex h-full flex-1 flex-col items-center justify-end gap-1 rounded-t-lg px-0.5 transition ${
                        isHovered ? 'bg-[#FAF7F2]' : ''
                      }`}
                    >
                      <div className="flex h-40 w-full items-end justify-center gap-0.5">
                        <div
                          className="w-2.5 rounded-t-md bg-[#B08D57] transition-all duration-300 group-hover:bg-[#9F7753]"
                          style={{ height: `${Math.max(point.page_views > 0 ? 6 : 2, viewsPct)}%` }}
                          title={`${point.date} — مشاهدات: ${point.page_views}`}
                        />
                        <div
                          className="w-2.5 rounded-t-md bg-[#2B2B2B] transition-all duration-300"
                          style={{
                            height: `${Math.max(point.unique_visitors > 0 ? 6 : 2, visitorsPct)}%`,
                          }}
                          title={`${point.date} — زوار فريدون: ${point.unique_visitors}`}
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-[#78828A] tabular-nums-west">
                        {formatShortDate(point.date)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Grid: Top Pages + Traffic Sources & Devices */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Top 10 Pages */}
        <div className="rounded-3xl border border-[#EFE7DA] bg-white p-6 shadow-ambient lg:col-span-7">
          <h3 className="text-base font-extrabold text-[#2B2B2B]">
            أكثر الصفحات زيارة (Top 10)
          </h3>
          <p className="mt-0.5 text-xs text-[#78828A]">
            الصفحات والعقارات والمشاريع الأكثر تصفحاً خلال الفترة المحددة
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-[#EFE7DA] text-[#78828A]">
                  <th className="py-2.5 pe-3 font-bold">المسار / الصفحة</th>
                  <th className="px-3 py-2.5 font-bold">المشاهدات</th>
                  <th className="ps-3 py-2.5 font-bold">زوار فريدون</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FAF7F2] tabular-nums-west">
                {(data?.top_pages ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-[#78828A]">
                      لا توجد زيارات مسجلة بعد في هذه الفترة.
                    </td>
                  </tr>
                ) : (
                  (data?.top_pages ?? []).map((row) => (
                    <tr key={row.path} className="transition hover:bg-[#FAF7F2]/70">
                      <td className="max-w-[260px] py-3 pe-3">
                        <Link
                          href={row.path}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 font-mono text-[11px] font-bold text-[#2B2B2B] hover:text-[#9F7753]"
                        >
                          <span dir="ltr" className="truncate">
                            {row.path}
                          </span>
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                        </Link>
                      </td>
                      <td className="px-3 py-3 font-black text-[#9F7753]">
                        {row.page_views.toLocaleString('en-US')}
                      </td>
                      <td className="ps-3 py-3 font-bold text-[#2B2B2B]">
                        {row.unique_visitors.toLocaleString('en-US')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Traffic Sources + Device Breakdown */}
        <div className="space-y-6 lg:col-span-5">
          {/* Traffic Sources */}
          <div className="rounded-3xl border border-[#EFE7DA] bg-white p-6 shadow-ambient">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#9F7753]" aria-hidden="true" />
              <h3 className="text-base font-extrabold text-[#2B2B2B]">مصادر الزيارات</h3>
            </div>

            <div className="mt-4 space-y-3 tabular-nums-west">
              {(data?.traffic_sources ?? []).length === 0 ? (
                <p className="py-4 text-center text-xs text-[#78828A]">
                  لا توجد مصادر مسجلة بعد.
                </p>
              ) : (
                (data?.traffic_sources ?? []).map((src) => {
                  const pct =
                    totalSourceViews > 0
                      ? Math.round((src.page_views / totalSourceViews) * 100)
                      : 0;
                  return (
                    <div key={src.source} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#2B2B2B]">
                          {formatSourceLabel(src.source)}
                        </span>
                        <span className="font-semibold text-[#5C5855]">
                          {src.page_views.toLocaleString('en-US')} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#FAF7F2]">
                        <div
                          className="h-full rounded-full bg-[#B08D57]"
                          style={{ width: `${Math.max(pct, 3)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Device Breakdown */}
          <div className="rounded-3xl border border-[#EFE7DA] bg-white p-6 shadow-ambient">
            <h3 className="text-base font-extrabold text-[#2B2B2B]">توزيع الأجهزة</h3>
            <div className="mt-4 grid grid-cols-3 gap-3 tabular-nums-west">
              {(
                [
                  {
                    key: 'mobile',
                    label: 'موبايل',
                    count: data?.device_breakdown.mobile ?? 0,
                    Icon: Smartphone,
                  },
                  {
                    key: 'desktop',
                    label: 'كمبيوتر',
                    count: data?.device_breakdown.desktop ?? 0,
                    Icon: Monitor,
                  },
                  {
                    key: 'tablet',
                    label: 'تابلت',
                    count: data?.device_breakdown.tablet ?? 0,
                    Icon: Tablet,
                  },
                ] as const
              ).map(({ key, label, count, Icon }) => {
                const pct = totalDevices > 0 ? Math.round((count / totalDevices) * 100) : 0;
                return (
                  <div
                    key={key}
                    className="rounded-2xl border border-[#EFE7DA] bg-[#FAF7F2] p-3.5 text-center"
                  >
                    <Icon
                      className="mx-auto h-5 w-5 text-[#9F7753]"
                      aria-hidden="true"
                    />
                    <p className="mt-2 text-[11px] font-bold text-[#5C5855]">{label}</p>
                    <p className="mt-1 text-lg font-black text-[#2B2B2B]">{pct}%</p>
                    <p className="text-[10px] font-semibold text-[#78828A]">
                      {count.toLocaleString('en-US')} زيارة
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
