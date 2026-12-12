import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/layout/Container';

export const metadata: Metadata = {
  title: 'الأسئلة الشائعة',
  description:
    'إجابات واضحة على أبرز الأسئلة الشائعة للمشترين والمغتربين من أبناء سوهاج والشركات العقارية والمعلنين على منصة ريزيدنزا.',
};

const FAQ_SECTIONS = [
  {
    badge: 'للمشترين والمستأجرين',
    title: 'الاستفسار والشراء والمعاينة في سوهاج',
    items: [
      {
        q: 'ما معنى عبارة «معتمد للنشر — تمت مراجعة البيانات» على الإعلان؟',
        a: 'تعني أن فريق ريزيدنزا راجع اكتمال البيانات الأساسية والصور والهيكل المالي المعلن (سعر الكاش أو التقسيط) قبل إتاحة الإعلان للجمهور، وذلك لضمان جودة العرض ومنع الإعلانات المضللة. ومع ذلك، لا تُعد هذه المراجعة بديلاً عن الفحص القانوني الرسمي لمستندات الملكية لدى الشهر العقاري أو جهاز مدينة سوهاج الجديدة عند التعاقد.',
      },
      {
        q: 'كيف تضمن المنصة وضوح أسعار الكاش والتقسيط؟',
        a: 'تُلزم ريزيدنزا كل معلن بفصل سعر الكاش الفوري عن إجمالي سعر التقسيط، مع توضيح قيمة المقدم (أو النص على «بدون مقدم 0 ج.م» عند توفره) ومدة السداد بالأشهر وقيمة القسط، حتى يتمكن المشتري من المقارنة بشفافية تامة.',
      },
      {
        q: 'هل تتقاضى ريزيدنزا عمولة من المشتري عند التواصل؟',
        a: 'لا تتقاضى منصة ريزيدنزا أي عمولات خفية من المشترين أو الباحثين عن سكن؛ يمكنك التواصل مباشرة مع المالك أو الوسيط أو شركة التطوير عبر الهاتف أو واتساب أو نموذج الاستفسار داخل صفحة العقار باستخدام الكود المرجعي (RES-2026-xxxxx).',
      },
    ],
  },
  {
    badge: 'للمغتربين من أبناء سوهاج',
    title: 'الشراء والاستثمار عن بُعد للمغتربين',
    items: [
      {
        q: 'أنا مقيم خارج مصر، كيف أتابع الفرص العقارية في سوهاج وسوهاج الجديدة بأمان؟',
        a: 'تتيح لك ريزيدنزا استكشاف الموقع الجغرافي الدقيق للوحدة على الخريطة التفاعلية، وحفظ الوحدات في قائمة المفضلة، ومقارنة حتى 3 وحدات جنباً إلى جنب، بالإضافة إلى الاطلاع على الموقف القانوني المصرّح به (مثل الشهر العقاري أو قرار التخصيص أو صحة التوقيع) قبل تكليف من ينوب عنك للمعاينة الميدانية.',
      },
      {
        q: 'هل يمكنني طلب عقار بمواصفات محددة إذا لم أجد الوحدة المناسبة؟',
        a: 'نعم، عبر خدمة «اطلب عقارك» المجانية يمكنك تحديد نوع العقار والمنطقة المفضلة من بين 38 منطقة ومركزاً في سوهاج والميزانية القصوى، ليتم توجيه طلبك إلى الشركاء العقاريين المعتمدين.',
      },
    ],
  },
  {
    badge: 'للشركات العقارية والمطورين والملاك',
    title: 'النشر والاعتماد وواجهات الشركات',
    items: [
      {
        q: 'كيف يمكن لشركة تطوير أو مكتب وساطة عقارية الانضمام إلى ريزيدنزا؟',
        a: 'يمكنك إنشاء حساب جديد من صفحة التسجيل واختيار صفة «شركة عقارية / مطور» أو «وسيط عقاري»، ثم استكمال ملف الشركة في لوحة التحكم للحصول على واجهة عرض مخصصة تعرض مشاريعكم ووحداتكم المعتمدة في سوهاج.',
      },
      {
        q: 'كم تستغرق مراجعة الإعلان الجديد قبل ظهوره؟',
        a: 'يخضع كل إعلان جديد أو تعديل جوهري لمراجعة سريعة من إدارة المنصة للتأكد من مطابقة الصور والوصف والأسعار لضوابط النشر، وغالباً ما يتم البت فيه خلال ساعات العمل الرسمية.',
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <div className="py-12 lg:py-20">
      <Container>
        <header className="mb-12 rounded-3xl bg-[#F3EDE2] p-8 sm:p-12">
          <span className="inline-block rounded-full bg-white px-4 py-1 text-xs font-bold text-[#9F7753] shadow-2xs">
            مركز المساعدة والمعرفة
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#131E26] sm:text-5xl">
            الأسئلة الشائعة — ريزيدنزا سوهاج
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#4A555E]">
            دليل شامل يجيب عن استفسارات المشترين والمغتربين من أبناء محافظة سوهاج والشركات العقارية والمطورين حول آليات المراجعة والشفافية المالية والتواصل المباشر.
          </p>
        </header>

        <div className="space-y-10">
          {FAQ_SECTIONS.map((section) => (
            <section
              key={section.title}
              className="rounded-3xl bg-white p-7 shadow-ambient sm:p-10"
            >
              <span className="inline-block rounded-full bg-[#F7EFE0] px-3.5 py-1 text-xs font-bold text-[#8E6722]">
                {section.badge}
              </span>
              <h2 className="mt-3 text-2xl font-extrabold text-[#131E26]">
                {section.title}
              </h2>

              <div className="mt-6 space-y-4">
                {section.items.map((item) => (
                  <div
                    key={item.q}
                    className="rounded-2xl border border-[#403E3D]/10 bg-[#FAF7F2] p-5 sm:p-6"
                  >
                    <h3 className="text-base font-extrabold text-[#403E3D]">
                      {item.q}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#5C5855]">
                      {item.a}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <section className="mt-12 rounded-3xl bg-nile-luxury p-8 text-white shadow-ambient-lg sm:p-10">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-extrabold text-white">
                هل لديك سؤال لم تجد إجابته هنا؟
              </h2>
              <p className="mt-1.5 text-sm text-white/80">
                فريق ريزيدنزا سوهاج جاهز للرد على استفساراتكم على مدار الأسبوع.
              </p>
            </div>
            <Link
              href="/contact"
              className="shrink-0 rounded-full bg-[#9F7753] px-7 py-3 text-xs font-extrabold text-white transition hover:bg-[#8A6346]"
            >
              تواصل معنا الآن &#8592;
            </Link>
          </div>
        </section>
      </Container>
    </div>
  );
}
