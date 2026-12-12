import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/layout/Container';

export const metadata: Metadata = {
  title: 'الشروط والأحكام',
  description:
    'الشروط والأحكام المنظمة لاستخدام منصة ريزيدنزا العقارية في محافظة سوهاج للمشترين والمعلنين والشركات العقارية.',
};

const TERMS_SECTIONS = [
  {
    number: '01',
    title: 'نطاق الخدمة وطبيعة المنصة',
    body: 'منصة ريزيدنزا (RESIDENZA) هي منصة إلكترونية متخصصة في عرض وتسويق العقارات المعتمدة للنشر داخل نطاق محافظة سوهاج ومدينة سوهاج الجديدة ومراكزها. تعمل المنصة كوسيط تقني لعرض البيانات والأسعار والتواصل المباشر بين الباحثين عن العقارات والمعلنين (ملاك، وسطاء، وشركات تطوير)، ولا تُعد طرفاً في عقود البيع أو الإيجار المبرمة بين الأطراف.',
  },
  {
    number: '02',
    title: 'ضوابط الاعتماد الإعلاني («معتمد للنشر»)',
    body: 'تخضع كافة الإعلانات العقارية لمراجعة إدارية للتحقق من اكتمال البيانات الأساسية والصور ووضوح هيكل السداد (الكاش والتقسيط). شارة «معتمد للنشر — تمت مراجعة البيانات» تفيد بمطابقة الإعلان لمعايير العرض على المنصة ولا تُغني عن الفحص القانوني والهندسي المستقل لمستندات الملكية أو التراخيص لدى الجهات الرسمية المختصة.',
  },
  {
    number: '03',
    title: 'التزامات المعلنين والشركات العقارية',
    body: 'يلتزم المعلن بصحة ودقة كافة البيانات المدرجة (المساحة، الموقع، السعر، الموقف القانوني، وحالة المرافق)، وبامتلاكه الصفة القانونية أو التفويض الساري لعرض الوحدة. يُحظر نشر إعلانات وهمية أو مكررة أو وضع أسعار مضللة تخالف شروط السداد الفعلية.',
  },
  {
    number: '04',
    title: 'الشفافية المالية وحظر العمولات الخفية',
    body: 'يلتزم المعلن بالفصل التام بين سعر الكاش وإجمالي سعر التقسيط وقيمة المقدم ومدة السداد. تتيح المنصة التواصل المباشر دون فرض أي رسوم مخفية على المشتري عند تصفح العقارات أو إرسال الاستفسارات.',
  },
  {
    number: '05',
    title: 'الملكية الفكرية وإيقاف الحسابات المخالفة',
    body: 'جميع العلامات التجارية والتصاميم والأكواد المرجعية (RES-2026) خاصة بمنصة ريزيدنزا. تحتفظ إدارة المنصة بالحق في تعليق أو إزالة أي إعلان أو حساب يثبت مخالفته لضوابط الصدق والشفافية أو ورود بلاغات موثقة بحقه.',
  },
];

export default function TermsPage() {
  return (
    <div className="py-12 lg:py-20">
      <Container>
        <header className="mb-12 rounded-3xl bg-[#F3EDE2] p-8 sm:p-12">
          <span className="inline-block rounded-full bg-white px-4 py-1 text-xs font-bold text-[#9F7753] shadow-2xs">
            الحوكمة والضوابط القانونية
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#131E26] sm:text-5xl">
            الشروط والأحكام
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#4A555E]">
            تنظم هذه الشروط والأحكام استخدامك لمنصة ريزيدنزا سوهاج، سواء كنت زائراً، مشترياً، مستأجراً، أو معلناً معتمداً. استمرارك في استخدام المنصة يعني موافقتك على هذه الضوابط.
          </p>
        </header>

        <div className="space-y-6">
          {TERMS_SECTIONS.map((sec) => (
            <section
              key={sec.number}
              className="rounded-3xl bg-white p-7 shadow-ambient sm:p-9"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAD8] text-xs font-extrabold text-[#9F7753] tabular-nums-west">
                  {sec.number}
                </span>
                <h2 className="text-xl font-extrabold text-[#131E26]">
                  {sec.title}
                </h2>
              </div>
              <p className="mt-4 text-sm leading-loose text-[#5C5855]">
                {sec.body}
              </p>
            </section>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 shadow-ambient">
          <p className="text-xs font-bold text-[#5C5855]">
            لأي استفسارات قانونية أو ملاحظات حول الشروط والأحكام:
          </p>
          <div className="flex items-center gap-3">
            <Link
              href="/privacy"
              className="rounded-full bg-[#FAF7F2] px-5 py-2.5 text-xs font-bold text-[#403E3D] transition hover:bg-[#F3EAD8]"
            >
              سياسة الخصوصية
            </Link>
            <Link
              href="/contact"
              className="rounded-full bg-[#403E3D] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#9F7753]"
            >
              تواصل مع الإدارة &#8592;
            </Link>
          </div>
        </div>
      </Container>
    </div>
  );
}
