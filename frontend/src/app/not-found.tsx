import React from 'react';
import Link from 'next/link';
import { Container } from '@/components/layout/Container';

export default function NotFound() {
  return (
    <div className="py-20 lg:py-28">
      <Container>
        <div className="mx-auto max-w-xl rounded-3xl border border-[#CEB38F]/35 bg-white p-8 text-center shadow-ambient sm:p-12">
          <span className="inline-block rounded-full bg-[#F3EAD8] px-4 py-1 text-xs font-extrabold text-[#9F7753] tabular-nums-west">
            404 · الصفحة غير موجودة
          </span>
          <h1 className="mt-4 text-2xl font-extrabold text-[#403E3D] sm:text-3xl">
            لم نتمكن من العثور على هذه الصفحة
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5C5855]">
            قد يكون الرابط الذي تحاول زيارته غير صحيح أو تم إزالة العقار أو نقله. يمكنك تصفح أحدث العقارات المعتمدة في محافظة سوهاج.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/properties"
              className="rounded-full bg-[#9F7753] px-6 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#8A6346] active:scale-[0.98]"
            >
              تصفح العقارات
            </Link>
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
