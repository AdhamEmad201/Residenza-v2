'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Container } from '@/components/layout/Container';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';

interface ContactFieldErrors {
  fullName?: string;
  phone?: string;
  message?: string;
}

function ContactPageContent() {
  const searchParams = useSearchParams();
  const refParam = searchParams.get('ref')?.trim() || '';
  const propertyParam = searchParams.get('property')?.trim() || '';

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [topic, setTopic] = useState('general');
  const [referenceCode, setReferenceCode] = useState(refParam);
  const [message, setMessage] = useState(() => {
    if (propertyParam && refParam) {
      return `أرغب في الاستفسار عن العقار: ${propertyParam} (الكود المرجعي: ${refParam}).`;
    }
    if (propertyParam) {
      return `أرغب في الاستفسار عن العقار: ${propertyParam}.`;
    }
    if (refParam) {
      return `أرغب في الاستفسار عن العقار رقم ${refParam}.`;
    }
    return '';
  });
  const [errorText, setErrorText] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ContactFieldErrors>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (refParam) {
      setReferenceCode(refParam);
    }
    if (propertyParam || refParam) {
      setMessage((prev) => {
        if (prev.trim()) return prev;
        if (propertyParam && refParam) {
          return `أرغب في الاستفسار عن العقار: ${propertyParam} (الكود المرجعي: ${refParam}).`;
        }
        if (propertyParam) {
          return `أرغب في الاستفسار عن العقار: ${propertyParam}.`;
        }
        return `أرغب في الاستفسار عن العقار رقم ${refParam}.`;
      });
    }
  }, [refParam, propertyParam]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);
    setFieldErrors({});

    const nextErrors: ContactFieldErrors = {};

    if (fullName.trim().length < 3) {
      nextErrors.fullName = 'يرجى إدخال الاسم الكامل بشكل صحيح (3 أحرف على الأقل).';
    }

    const egyptPhonePattern = /^(?:\+?20|0)?1[0125]\d{8}$/;
    if (!egyptPhonePattern.test(phone.trim())) {
      nextErrors.phone = 'يرجى إدخال رقم هاتف مصري صحيح (مثال: 010xxxxxxxx).';
    }

    if (message.trim().length < 10) {
      nextErrors.message = 'يرجى كتابة تفاصيل الاستفسار أو الرسالة (10 أحرف على الأقل).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setErrorText('يرجى مراجعة الحقول الموضحة أدناه قبل إرسال المراسلة.');
      return;
    }

    setSubmitted(true);
  };

  return (
    <div className="py-12 lg:py-20">
      <Container>
        <header className="mb-12 rounded-3xl bg-[#F3EDE2] p-8 sm:p-12">
          <span className="inline-block rounded-full bg-white px-4 py-1 text-xs font-bold text-[#A67C33] shadow-2xs">
            خدمة رقمية أونلاين · تواصل مباشر
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#131E26] sm:text-5xl">
            نسعد بخدمتكم في محافظة سوهاج
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#4A555E]">
            يستقبل فريق ريزيدنزا في محافظة سوهاج استفسارات الملاك، الوسطاء العقاريين المعتمدين، وشركات التطوير العقاري، بالإضافة إلى طلبات المراجعة والدعم الفني.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Office Info Cards Column */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-3xl bg-white p-6 shadow-ambient space-y-5">
              <div className="rounded-2xl bg-[#FAF7F2] p-4">
                <span className="text-xs font-bold text-[#A67C33]">
                  نطاق العمل
                </span>
                <p className="mt-1 text-sm font-bold text-[#131E26]">
                  منصة رقمية أونلاين بالكامل — نخدم جميع مدن ومراكز محافظة سوهاج
                </p>
              </div>

              <div className="rounded-2xl bg-[#FAF7F2] p-4">
                <span className="text-xs font-bold text-[#A67C33]">
                  مواعيد العمل الرسمية
                </span>
                <p className="mt-1 text-sm font-bold text-[#131E26] tabular-nums-west">
                  24 ساعة يومياً — طوال أيام الأسبوع
                </p>
              </div>

              <div className="rounded-2xl bg-[#FAF7F2] p-4">
                <span className="text-xs font-bold text-[#A67C33]">
                  البريد الإلكتروني
                </span>
                <a
                  href="mailto:residenzarealestate@gmail.com"
                  className="mt-1 block font-mono text-sm font-bold text-[#131E26] transition hover:text-[#9F7753]"
                >
                  residenzarealestate@gmail.com
                </a>
              </div>

              <div className="rounded-2xl bg-[#FAF7F2] p-4">
                <span className="text-xs font-bold text-[#A67C33]">
                  الهاتف المباشر وواتساب
                </span>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <a
                    href="tel:+201557377655"
                    className="font-mono text-sm font-bold text-[#131E26] tabular-nums-west transition hover:text-[#9F7753]"
                    dir="ltr"
                  >
                    +201557377655
                  </a>
                  <a
                    href="https://wa.me/201557377655"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-[#136F48] px-3 py-1 text-[11px] font-bold text-white transition hover:bg-[#0F5A3A]"
                  >
                    مراسلة واتساب
                  </a>
                </div>
              </div>
            </div>

            <div className="rounded-3xl bg-[#F7EFE0] p-6 text-xs leading-relaxed text-[#8E6722]">
              <strong className="text-[#131E26]">ملاحظة للمشترين والمستأجرين:</strong>{' '}
              للاستفسار عن وحدة عقارية محددة، يُرجى فتح صفحة العقار واستخدام نموذج «استفسر عن هذه الوحدة» أو زر «تواصل عبر واتساب الآن» مع الإشارة إلى الكود المرجعي (مثال: RES-2026-00001).
            </div>
          </div>

          {/* Validated Inquiry Form Card */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-white p-7 shadow-ambient-lg sm:p-10">
              <span className="text-xs font-bold text-[#C59B4E]">
                مراسلة فورية
              </span>
              <h2 className="mt-1 text-2xl font-extrabold text-[#131E26]">
                نموذج التواصل والدعم
              </h2>

              {submitted ? (
                <div
                  role="status"
                  dir="rtl"
                  className="mt-6 rounded-2xl bg-[#E8F6EF] p-6 text-start [unicode-bidi:plaintext]"
                >
                  <span className="inline-block rounded-full bg-[#136F48] px-3 py-1 text-[11px] font-bold text-white">
                    تم الإرسال بنجاح ✓
                  </span>
                  <h3 className="mt-3 text-lg font-bold text-[#131E26]">
                    تم استلام رسالتك بنجاح، {fullName}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4A555E]">
                    سيتواصل معك فريق دعم ريزيدنزا سوهاج عبر الرقم{' '}
                    <span className="font-mono font-bold text-[#131E26]" dir="ltr">
                      {phone}
                    </span>
                    .
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setMessage('');
                      setReferenceCode('');
                    }}
                    className="mt-5 cursor-pointer rounded-full bg-[#131E26] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#1E2E3A]"
                  >
                    إرسال رسالة جديدة
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                  {errorText && (
                    <div
                      role="alert"
                      dir="rtl"
                      className="rounded-2xl bg-red-50 p-4 text-xs font-bold text-red-700 [unicode-bidi:plaintext]"
                    >
                      {errorText}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <Input
                      label="الاسم الكامل"
                      required
                      placeholder="أدخل اسمك الثلاثي"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (fieldErrors.fullName) {
                          setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                        }
                      }}
                      error={fieldErrors.fullName}
                    />

                    <Input
                      label="رقم الهاتف / واتساب"
                      required
                      dir="ltr"
                      placeholder="010xxxxxxxx"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (fieldErrors.phone) {
                          setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                        }
                      }}
                      error={fieldErrors.phone}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <Select
                      label="موضوع المراسلة"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      options={[
                        { value: 'general', label: 'استفسار عام عن المنصة' },
                        { value: 'listing_help', label: 'مساعدة في إدراج أو اعتماد عقار' },
                        { value: 'company_onboarding', label: 'اعتماد شركة تطوير أو مكتب وساطة' },
                        { value: 'report_listing', label: 'ملاحظة حول إعلان منشور' },
                      ]}
                    />

                    <Input
                      label="كود العقار (اختياري)"
                      placeholder="RES-2026-00001"
                      dir="ltr"
                      value={referenceCode}
                      onChange={(e) => setReferenceCode(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5 text-start">
                    <label
                      htmlFor="contact-message"
                      className="block text-xs font-bold text-[#131E26]"
                    >
                      تفاصيل الرسالة <span className="ms-1 text-[#C59B4E]">*</span>
                    </label>
                    <textarea
                      id="contact-message"
                      rows={5}
                      required
                      aria-invalid={Boolean(fieldErrors.message)}
                      placeholder="اكتب استفسارك أو ملاحظتك بالتفصيل..."
                      value={message}
                      onChange={(e) => {
                        setMessage(e.target.value);
                        if (fieldErrors.message) {
                          setFieldErrors((prev) => ({ ...prev, message: undefined }));
                        }
                      }}
                      className={`w-full rounded-2xl bg-[#FAF7F2] p-4 text-sm text-[#131E26] ring-1 placeholder:text-[#78828A] transition-all focus:bg-white focus:ring-2 focus:outline-none ${
                        fieldErrors.message
                          ? 'ring-red-600 focus:ring-red-600'
                          : 'ring-[#131E26]/10 focus:ring-[#C59B4E]'
                      }`}
                    />
                    {fieldErrors.message && (
                      <p
                        role="alert"
                        dir="rtl"
                        className="text-xs font-semibold text-red-700 [unicode-bidi:plaintext]"
                      >
                        {fieldErrors.message}
                      </p>
                    )}
                  </div>

                  <div className="pt-2">
                    <Button type="submit" variant="gold" size="lg">
                      إرسال المراسلة
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}

export default function ContactPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 lg:py-20">
          <Container>
            <div className="h-96 animate-pulse rounded-3xl bg-white/70 p-8 shadow-ambient" />
          </Container>
        </div>
      }
    >
      <ContactPageContent />
    </Suspense>
  );
}
