'use client';

import React, { useEffect, useState } from 'react';
import { getPublicLocations, submitBuyerRequest } from '@/lib/api/public';
import { ApiError } from '@/lib/api/client';
import type { Location } from '@/types/api';

const FALLBACK_SOHAG_AREAS = [
  'حي الشرق (مدينة سوهاج)',
  'حي الغرب (مدينة سوهاج)',
  'مدينة ناصر',
  'حي راشد',
  'حي الكوثر',
  'مدينة سوهاج الجديدة (الكوامل)',
  'الكوامل بحري',
  'أخميم',
  'أخميم الجديدة',
  'نيدة',
  'الحواويش',
  'المنشاة',
  'أولاد سلامة',
  'الرويهب',
  'طهطا',
  'شطورة',
  'ساحل طهطا',
  'جرجا',
  'العوامر بحري',
  'بيت داود',
  'البلينا',
  'عرابة أبيدوس',
  'برديس',
  'المراغة',
  'بناويط',
  'شندويل البلد',
  'طما',
  'مشطا',
  'الرياينة المعلق',
  'جهينة',
  'جهينة الشرقية',
  'ساقلتة',
  'الجلاوية',
  'دار السلام',
  'أولاد يحيى',
  'العسيرات',
  'أولاد حمزة',
  'الجزيرة الوسطى',
];

const PROPERTY_TYPES = [
  'شقة سكنية',
  'فيلا مستقلة / تاون هاوس',
  'مقر تجاري / محل',
  'مقر إداري / عيادة',
  'أرض سكنية أو استثمارية',
];

function extractAreaNames(locations: Location[]): string[] {
  const names: string[] = [];
  const seen = new Set<string>();

  const walk = (nodes: Location[]) => {
    for (const loc of nodes) {
      if (loc.type !== 'governorate' && loc.name_ar && !seen.has(loc.name_ar)) {
        seen.add(loc.name_ar);
        names.push(loc.name_ar);
      }
      if (loc.children && loc.children.length > 0) {
        walk(loc.children);
      }
    }
  };

  walk(locations);
  return names;
}

export function BuyerRequestBanner() {
  const [isOpen, setIsOpen] = useState(false);
  const [areas, setAreas] = useState<string[]>(FALLBACK_SOHAG_AREAS);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [propertyType, setPropertyType] = useState(PROPERTY_TYPES[0]);
  const [area, setArea] = useState(FALLBACK_SOHAG_AREAS[0]);
  const [budgetMax, setBudgetMax] = useState('');
  const [notes, setNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    let active = true;
    async function loadAreas() {
      const flatLocations = await getPublicLocations({ flat: true });
      let names = extractAreaNames(flatLocations);
      if (names.length === 0) {
        const treeLocations = await getPublicLocations();
        names = extractAreaNames(treeLocations);
      }
      if (!active || names.length === 0) return;
      setAreas(names);
      setArea((prev) => (names.includes(prev) ? prev : names[0]));
    }
    void loadAreas();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);
    setFieldErrors({});

    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 3) {
      nextErrors.name = 'يرجى إدخال الاسم بالكامل (3 أحرف على الأقل).';
    }
    if (!/^(?:\+?20|0)?1[0125]\d{8}$/.test(phone.trim())) {
      nextErrors.phone = 'يرجى إدخال رقم هاتف مصري صحيح (مثال: 010xxxxxxxx).';
    }
    if (!area.trim()) {
      nextErrors.area = 'يرجى اختيار المنطقة المفضلة في سوهاج.';
    }
    if (budgetMax.trim() && (Number.isNaN(Number(budgetMax)) || Number(budgetMax) < 0)) {
      nextErrors.budget_max = 'يرجى إدخال ميزانية رقمية صحيحة.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setErrorMsg('يرجى مراجعة الحقول الموضحة أدناه قبل إرسال الطلب.');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await submitBuyerRequest({
        name: name.trim(),
        phone: phone.trim(),
        property_type: propertyType,
        area,
        budget_max: budgetMax.trim() ? Number(budgetMax) : null,
        notes: notes.trim() || undefined,
      });
      setSuccessMsg(res.message || 'تم استلام طلبك العقاري بنجاح!');
      setName('');
      setPhone('');
      setBudgetMax('');
      setNotes('');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.errors) {
          const mapped: Record<string, string> = {};
          for (const [key, msgs] of Object.entries(err.errors)) {
            if (Array.isArray(msgs) && msgs[0]) mapped[key] = msgs[0];
          }
          setFieldErrors(mapped);
        }
      } else {
        setErrorMsg('تعذر إرسال الطلب حالياً، يرجى المحاولة لاحقاً.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="rounded-3xl bg-gradient-to-l from-[#403E3D] to-[#2F2D2C] p-6 text-white shadow-ambient-lg sm:p-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <span className="inline-block rounded-full bg-[#9F7753]/30 px-3.5 py-1 text-xs font-bold text-[#CEB38F]">
              خدمة «اطلب عقارك» المجانية
            </span>
            <h3 className="text-xl font-extrabold text-white sm:text-2xl">
              لم تجد العقار المطابق لمواصفاتك وميزانيتك؟
            </h3>
            <p className="text-xs leading-relaxed text-[#F3EAD8]/85 sm:text-sm">
              سجّل مواصفات العقار المطلوب في سوهاج أو سوهاج الجديدة وسنوجه طلبك فوراً لأفضل شركات التطوير والوكلاء المعتمدين.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setSuccessMsg(null);
              setErrorMsg(null);
              setFieldErrors({});
              setIsOpen(true);
            }}
            className="shrink-0 cursor-pointer rounded-full bg-[#9F7753] px-7 py-3.5 text-xs font-extrabold text-white shadow-md transition hover:bg-[#8A6346]"
          >
            اطلب عقارك الآن &#8592;
          </button>
        </div>
      </div>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="نموذج اطلب عقارك"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
          className="motion-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="motion-modal-panel relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-ambient-lg sm:p-8">
            <div className="flex items-center justify-between border-b border-[#403E3D]/10 pb-4">
              <div>
                <span className="text-xs font-bold text-[#9F7753]">خدمة المستشار العقاري</span>
                <h3 className="text-xl font-extrabold text-[#403E3D]">اطلب عقارك في سوهاج</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="cursor-pointer rounded-full bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-[#403E3D] hover:bg-[#F3EAD8]"
              >
                إغلاق ✕
              </button>
            </div>

            {successMsg ? (
              <div className="py-8 text-center space-y-4">
                <div className="motion-success-pop mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E8F6EF] text-2xl text-[#136F48]">
                  ✓
                </div>
                <p className="text-base font-extrabold text-[#403E3D]">{successMsg}</p>
                <p className="text-xs text-[#5C5855]">
                  تم توجيه طلبك إلى غرفة التحكم ليقوم الشريك العقاري المختص بالتواصل معك.
                </p>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="cursor-pointer rounded-full bg-[#403E3D] px-6 py-2.5 text-xs font-bold text-white"
                >
                  حسناً
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                {errorMsg && (
                  <div
                    role="alert"
                    dir="rtl"
                    className="rounded-2xl bg-red-50 p-3 text-xs font-bold text-red-700 [unicode-bidi:plaintext]"
                  >
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="buyer-name" className="block text-xs font-bold text-[#403E3D]">
                      الاسم بالكامل <span className="text-[#9F7753]">*</span>
                    </label>
                    <input
                      id="buyer-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: '' }));
                      }}
                      placeholder="مثال: أحمد محمود"
                      aria-invalid={Boolean(fieldErrors.name)}
                      className={`mt-1 w-full rounded-2xl border bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#403E3D] focus:bg-white focus:outline-none ${
                        fieldErrors.name
                          ? 'border-red-600 focus:border-red-600'
                          : 'border-[#403E3D]/15 focus:border-[#9F7753]'
                      }`}
                    />
                    {fieldErrors.name && (
                      <p
                        role="alert"
                        dir="rtl"
                        className="mt-1 text-xs font-semibold text-red-700 [unicode-bidi:plaintext]"
                      >
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="buyer-phone" className="block text-xs font-bold text-[#403E3D]">
                      رقم الهاتف / واتساب <span className="text-[#9F7753]">*</span>
                    </label>
                    <input
                      id="buyer-phone"
                      type="tel"
                      required
                      dir="ltr"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: '' }));
                      }}
                      placeholder="010xxxxxxxx"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      className={`mt-1 w-full rounded-2xl border bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#403E3D] focus:bg-white focus:outline-none ${
                        fieldErrors.phone
                          ? 'border-red-600 focus:border-red-600'
                          : 'border-[#403E3D]/15 focus:border-[#9F7753]'
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p
                        role="alert"
                        dir="rtl"
                        className="mt-1 text-xs font-semibold text-red-700 [unicode-bidi:plaintext]"
                      >
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="buyer-type" className="block text-xs font-bold text-[#403E3D]">
                      نوع العقار المطلوب <span className="text-[#9F7753]">*</span>
                    </label>
                    <select
                      id="buyer-type"
                      value={propertyType}
                      onChange={(e) => setPropertyType(e.target.value)}
                      className="mt-1 w-full rounded-2xl border border-[#403E3D]/15 bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#403E3D] focus:border-[#9F7753] focus:bg-white focus:outline-none"
                    >
                      {PROPERTY_TYPES.map((pt) => (
                        <option key={pt} value={pt}>
                          {pt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="buyer-area" className="block text-xs font-bold text-[#403E3D]">
                      المنطقة المفضلة ({areas.length} منطقة) <span className="text-[#9F7753]">*</span>
                    </label>
                    <select
                      id="buyer-area"
                      value={area}
                      onChange={(e) => {
                        setArea(e.target.value);
                        if (fieldErrors.area) setFieldErrors((p) => ({ ...p, area: '' }));
                      }}
                      aria-invalid={Boolean(fieldErrors.area)}
                      className={`mt-1 w-full rounded-2xl border bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#403E3D] focus:bg-white focus:outline-none ${
                        fieldErrors.area
                          ? 'border-red-600 focus:border-red-600'
                          : 'border-[#403E3D]/15 focus:border-[#9F7753]'
                      }`}
                    >
                      {areas.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.area && (
                      <p
                        role="alert"
                        dir="rtl"
                        className="mt-1 text-xs font-semibold text-red-700 [unicode-bidi:plaintext]"
                      >
                        {fieldErrors.area}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="buyer-budget" className="block text-xs font-bold text-[#403E3D]">
                    الميزانية القصوى التقريبية (ج.م - اختياري)
                  </label>
                  <input
                    id="buyer-budget"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={budgetMax}
                    onChange={(e) => {
                      setBudgetMax(e.target.value);
                      if (fieldErrors.budget_max) setFieldErrors((p) => ({ ...p, budget_max: '' }));
                    }}
                    placeholder="1500000"
                    aria-invalid={Boolean(fieldErrors.budget_max)}
                    className={`mt-1 w-full rounded-2xl border bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#403E3D] focus:bg-white focus:outline-none ${
                      fieldErrors.budget_max
                        ? 'border-red-600 focus:border-red-600'
                        : 'border-[#403E3D]/15 focus:border-[#9F7753]'
                    }`}
                  />
                  {fieldErrors.budget_max && (
                    <p
                      role="alert"
                      dir="rtl"
                      className="mt-1 text-xs font-semibold text-red-700 [unicode-bidi:plaintext]"
                    >
                      {fieldErrors.budget_max}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="buyer-notes" className="block text-xs font-bold text-[#403E3D]">
                    مواصفات إضافية (المساحة، عدد الغرف، كاش أم تقسيط...)
                  </label>
                  <textarea
                    id="buyer-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="اكتب أي تفاصيل تساعدنا في ترشيح أنسب الوحدات لك..."
                    className="mt-1 w-full rounded-2xl border border-[#403E3D]/15 bg-[#FAF7F2] px-4 py-2.5 text-xs font-medium text-[#403E3D] focus:border-[#9F7753] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="cursor-pointer rounded-full bg-[#FAF7F2] px-5 py-2.5 text-xs font-bold text-[#403E3D]"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="cursor-pointer rounded-full bg-[#9F7753] px-7 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#8A6346] disabled:opacity-50"
                  >
                    {isSubmitting ? 'جارٍ الإرسال...' : 'إرسال الطلب الآن'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
