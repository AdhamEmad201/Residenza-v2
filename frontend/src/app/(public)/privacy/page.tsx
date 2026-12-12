import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/layout/Container';

export const metadata: Metadata = {
  title: 'سياسة الخصوصية',
  description:
    'سياسة الخصوصية وحماية البيانات الشخصية لزوار ومستخدمي منصة ريزيدنزا سوهاج العقارية.',
};

const PRIVACY_SECTIONS = [
  {
    number: '01',
    title: 'البيانات التي نقوم بجمعها',
    body: 'نجمع فقط البيانات اللازمة لتشغيل المنصة وتقديم الخدمة، وتشمل: بيانات الحساب للمعلنين والشركات (الاسم، البريد الإلكتروني، رقم الهاتف، اسم الشركة)، وبيانات الاستفسارات وطلبات الشراء («اطلب عقارك» ونماذج التواصل) مثل الاسم ورقم الهاتف وتفضيلات العقار.',
  },
  {
    number: '02',
    title: 'كيف نستخدم بياناتك؟',
    body: 'تُستخدم بيانات الاستفسارات حصراً لربطك بالوحدة العقارية المطلوبة أو توجيه طلبك إلى الشريك العقاري المختص في سوهاج. لا نقوم ببيع أو تأجير بياناتك الشخصية لأي أطراف تسويقية خارجية.',
  },
  {
    number: '03',
    title: 'التخزين المحلي (المفضلة والمقارنة)',
    body: 'تعتمد ميزات «المفضلة» و«مقارنة العقارات» على التخزين المحلي في متصفحك (localStorage) لحفظ اختياراتك وتقديم تجربة سريعة ومخصصة، كما يتم ربط المفضلة بحسابك عند تسجيل الدخول دون مشاركتها علناً.',
  },
  {
    number: '04',
    title: 'أمن المعلومات وحقوق المستخدم',
    body: 'نطبق معايير حماية تقنية وتنظيمية لصون بيانات الحسابات والوثائق المرفوعة. يحق لكل مستخدم مسجل طلب تحديث بياناته أو تعديلها عبر بوابة حسابي، أو التواصل مع إدارة المنصة لحذف بيانات الاستفسار.',
  },
];

export default function PrivacyPage() {
  return (
    <div className="py-12 lg:py-20">
      <Container>
        <header className="mb-12 rounded-3xl bg-[#F3EDE2] p-8 sm:p-12">
          <span className="inline-block rounded-full bg-white px-4 py-1 text-xs font-bold text-[#9F7753] shadow-2xs">
            حماية البيانات والخصوصية
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#131E26] sm:text-5xl">
            سياسة الخصوصية
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#4A555E]">
            تلتزم منصة ريزيدنزا سوهاج بحماية خصوصية بيانات زوارها ومعلنيها والتعامل مع كافة المعلومات الشخصية بمسؤولية وشفافية كاملة.
          </p>
        </header>

        <div className="space-y-6">
          {PRIVACY_SECTIONS.map((sec) => (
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
            لديك استفسار حول بياناتك الشخصية أو سياسة الخصوصية؟
          </p>
          <div className="flex items-center gap-3">
            <Link
              href="/terms"
              className="rounded-full bg-[#FAF7F2] px-5 py-2.5 text-xs font-bold text-[#403E3D] transition hover:bg-[#F3EAD8]"
            >
              الشروط والأحكام
            </Link>
            <Link
              href="/contact"
              className="rounded-full bg-[#403E3D] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#9F7753]"
            >
              تواصل معنا &#8592;
            </Link>
          </div>
        </div>
      </Container>
    </div>
  );
}
