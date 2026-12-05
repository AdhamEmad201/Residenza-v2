'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { Container } from '@/components/layout/Container';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled route error:', error);
  }, [error]);

  return (
    <div className="py-20 lg:py-28">
      <Container>
        <div className="mx-auto max-w-xl rounded-3xl border border-red-200/70 bg-white p-8 text-center shadow-ambient sm:p-12">
          <span className="inline-block rounded-full bg-red-50 px-4 py-1 text-xs font-extrabold text-red-700">
            حدث خطأ غير متوقع
          </span>
          <h1 className="mt-4 text-2xl font-extrabold text-[#403E3D] sm:text-3xl">
            تعذر تحميل هذه الصفحة حاليًا
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5C5855]">
            يرجى المحاولة مرة أخرى خلال لحظات أو العودة إلى الصفحة الرئيسية لمتابعة التصفح.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="cursor-pointer rounded-full bg-[#9F7753] px-6 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#8A6346] active:scale-[0.98]"
            >
              إعادة المحاولة
            </button>
            <Link
              href="/"
              className="rounded-full bg-[#403E3D] px-6 py-3 text-xs font-extrabold text-[#FAF7F2] shadow-sm transition hover:bg-[#2F2D2C] active:scale-[0.98]"
            >
              العودة للرئيسية
            </Link>
          </div>
        </div>
      </Container>
    </div>
  );
}
