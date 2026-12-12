'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { PublicProperty } from '@/types/api';
import { submitBuyerRequest } from '@/lib/api/public';
import { ApiError } from '@/lib/api/client';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';

export interface PropertyInquiryFormProps {
  property: PublicProperty;
}

const CONTACT_METHOD_OPTIONS = [
  { value: 'واتساب', label: 'رسالة واتساب' },
  { value: 'اتصال هاتفي', label: 'اتصال هاتفي' },
  { value: 'أي وسيلة متاحة', label: 'واتساب أو اتصال هاتفي' },
];

export function PropertyInquiryForm({ property }: PropertyInquiryFormProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredMethod, setPreferredMethod] = useState(CONTACT_METHOD_OPTIONS[0].value);
  const [message, setMessage] = useState(
    `أرغب في الاستفسار عن الوحدة (${property.reference_code}) ومعرفة تفاصيل المعاينة والسداد.`
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const contactPageHref = `/contact?ref=${encodeURIComponent(
    property.reference_code
  )}&property=${encodeURIComponent(property.title_ar)}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setSummaryError(null);
    setFieldErrors({});

    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 3) {
      nextErrors.name = 'يرجى إدخال الاسم الكامل (3 أحرف على الأقل).';
    }
    if (!/^(?:\+?20|0)?1[0125]\d{8}$/.test(phone.trim())) {
      nextErrors.phone = 'يرجى إدخال رقم هاتف مصري صحيح (مثال: 010xxxxxxxx).';
    }
    if (message.trim().length < 8) {
      nextErrors.message = 'يرجى كتابة استفسارك باختصار (8 أحرف على الأقل).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setSummaryError('يرجى مراجعة الحقول الموضحة أدناه قبل إرسال الاستفسار.');
      return;
    }

    setIsSubmitting(true);
    try {
      const budgetNumeric = property.price_egp ? Number(property.price_egp) : null;
      const compiledNotes = [
        `استفسار مباشر عن الوحدة: ${property.title_ar} (${property.reference_code})`,
        `وسيلة التواصل المفضلة: ${preferredMethod}`,
        `رسالة العميل: ${message.trim()}`,
      ].join('\n');

      const res = await submitBuyerRequest({
        name: name.trim(),
        phone: phone.trim(),
        property_type: property.category?.name_ar || 'عقار',
        area: property.location?.name_ar || 'سوهاج',
        budget_max:
          budgetNumeric !== null && !Number.isNaN(budgetNumeric) ? budgetNumeric : null,
        notes: compiledNotes,
      });

      setSuccessMessage(
        res.message || 'تم إرسال استفسارك بنجاح! سيتواصل معك المستشار العقاري قريباً.'
      );
      setName('');
      setPhone('');
    } catch (err) {
      if (err instanceof ApiError) {
        setSummaryError(err.message);
        if (err.errors) {
          const mapped: Record<string, string> = {};
          for (const [key, msgs] of Object.entries(err.errors)) {
            if (Array.isArray(msgs) && msgs[0]) mapped[key] = msgs[0];
          }
          setFieldErrors(mapped);
        }
      } else {
        setSummaryError('تعذر إرسال الاستفسار حالياً، يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="inquire-unit"
      aria-label="استفسر عن هذه الوحدة"
      className="rounded-3xl border border-[#CEB38F]/45 bg-white p-7 shadow-ambient"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-block rounded-full bg-[#F3EAD8] px-3.5 py-1 text-xs font-bold text-[#8A6346]">
            تواصل كتابي سريع
          </span>
          <h2 className="mt-2 text-xl font-extrabold text-[#131E26] sm:text-2xl">
            استفسر عن هذه الوحدة
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#5C5855]">
            تفضل المراسلة بدلاً من الاتصال؟ أرسل بياناتك وسيتواصل معك الفريق المختص بالوحدة{' '}
            <span className="font-mono font-bold text-[#403E3D] tabular-nums-west">
              ({property.reference_code})
            </span>
            .
          </p>
        </div>

        <Link
          href={contactPageHref}
          className="rounded-full bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-[#403E3D] transition hover:bg-[#F3EAD8]"
        >
          فتح في صفحة التواصل &#8592;
        </Link>
      </div>

      {successMessage ? (
        <div
          role="status"
          dir="rtl"
          className="mt-6 rounded-2xl bg-[#E8F6EF] p-6 text-start [unicode-bidi:plaintext]"
        >
          <span className="inline-block rounded-full bg-[#136F48] px-3 py-1 text-[11px] font-bold text-white">
            تم استلام استفسارك بنجاح ✓
          </span>
          <p className="mt-3 text-sm font-extrabold text-[#131E26]">{successMessage}</p>
          <p className="mt-1 text-xs text-[#4A555E]">
            احتفظ بالكود المرجعي{' '}
            <strong className="font-mono text-[#131E26] tabular-nums-west">
              {property.reference_code}
            </strong>{' '}
            للمتابعة السريعة.
          </p>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="mt-4 cursor-pointer rounded-full bg-[#403E3D] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#2F2D2C]"
          >
            إرسال استفسار آخر
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {summaryError && (
            <div
              role="alert"
              dir="rtl"
              className="rounded-2xl bg-red-50 p-4 text-xs font-bold text-red-700 [unicode-bidi:plaintext]"
            >
              {summaryError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="الاسم الكامل"
              required
              placeholder="أدخل اسمك"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: '' }));
              }}
              error={fieldErrors.name}
            />

            <Input
              label="رقم الهاتف / واتساب"
              required
              dir="ltr"
              placeholder="010xxxxxxxx"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: '' }));
              }}
              error={fieldErrors.phone}
            />
          </div>

          <Select
            label="وسيلة التواصل المفضلة"
            value={preferredMethod}
            onChange={(e) => setPreferredMethod(e.target.value)}
            options={CONTACT_METHOD_OPTIONS}
          />

          <div className="space-y-1.5 text-start">
            <label
              htmlFor="unit-inquiry-message"
              className="block text-xs font-bold text-[#403E3D]"
            >
              رسالتك أو استفسارك <span className="ms-1 text-[#9F7753]">*</span>
            </label>
            <textarea
              id="unit-inquiry-message"
              rows={3}
              required
              aria-invalid={Boolean(fieldErrors.message)}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (fieldErrors.message) setFieldErrors((p) => ({ ...p, message: '' }));
              }}
              placeholder="اكتب أسئلتك حول المعاينة أو نظام السداد..."
              className={`w-full rounded-2xl bg-[#FAF7F2] p-4 text-sm text-[#403E3D] ring-1 transition-all placeholder:text-[#7D7772] focus:bg-white focus:ring-2 focus:outline-none ${
                fieldErrors.message
                  ? 'ring-red-600 focus:ring-red-600'
                  : 'ring-[#403E3D]/12 focus:ring-[#9F7753]'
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

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-[#7D7772]">
              يتم توجيه استفسارك مباشرة دون عمولات إضافية.
            </span>
            <Button type="submit" variant="gold" size="md" isLoading={isSubmitting}>
              إرسال الاستفسار الآن
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
