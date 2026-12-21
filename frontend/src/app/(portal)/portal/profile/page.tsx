'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthContext';
import { getMyCompany, updatePortalProfile } from '@/lib/api/portal';
import { ACCOUNT_TYPE_LABELS } from '@/lib/api/public';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ApiError } from '@/lib/api/client';
import {
  getBrokerIdentityPreference,
  isBrokerAccount,
  isCompanyOrDeveloperAccount,
  setBrokerIdentityPreference,
} from '@/lib/auth/companyIdentity';

export default function PortalProfilePage() {
  const { user, refreshUser } = useAuth();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [companyName, setCompanyName] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [successText, setSuccessText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [brokerIdentityEnabled, setBrokerIdentityEnabled] = useState(false);
  const [hasExistingCompany, setHasExistingCompany] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setPhone(user.phone || '');
    setWhatsappNumber(user.whatsapp_number || '');
    setCompanyName(user.company_name || '');

    if (!isBrokerAccount(user)) {
      setBrokerIdentityEnabled(false);
      return;
    }

    const stored = getBrokerIdentityPreference(user.id);
    setBrokerIdentityEnabled(stored);

    let active = true;
    void getMyCompany()
      .then((res) => {
        if (active && res.data) {
          setHasExistingCompany(true);
          setBrokerIdentityEnabled(true);
          setBrokerIdentityPreference(user.id, true);
        }
      })
      .catch(() => {
        // Ignore
      });

    return () => {
      active = false;
    };
  }, [user]);

  if (!user) {
    return null;
  }

  const isCompanyUser = isCompanyOrDeveloperAccount(user);
  const isBrokerUser = isBrokerAccount(user);
  const showCompanyNameField = isCompanyUser || (isBrokerUser && brokerIdentityEnabled);

  const handleToggleBrokerIdentity = () => {
    const next = !brokerIdentityEnabled;
    setBrokerIdentityEnabled(next);
    setBrokerIdentityPreference(user.id, next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessText(null);
    setErrorText(null);
    setFieldErrors({});
    setIsSaving(true);

    try {
      await updatePortalProfile({
        name: name.trim(),
        phone: phone.trim(),
        whatsapp_number: whatsappNumber.trim() ? whatsappNumber.trim() : null,
        company_name: isCompanyUser
          ? companyName.trim()
          : isBrokerUser
            ? companyName.trim() || user.company_name || null
            : null,
        current_password: currentPassword ? currentPassword : null,
        password: newPassword ? newPassword : null,
        password_confirmation: passwordConfirmation ? passwordConfirmation : null,
      });

      await refreshUser();
      setCurrentPassword('');
      setNewPassword('');
      setPasswordConfirmation('');
      setSuccessText('تم تحديث بيانات الملف الشخصي بنجاح.');
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorText(error.message);
        if (error.errors) {
          setFieldErrors(error.errors);
        }
      } else {
        setErrorText('حدث خطأ أثناء تحديث الملف الشخصي.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="rounded-3xl bg-white p-7 shadow-ambient sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-block rounded-full bg-[#F7EFE0] px-3.5 py-1 text-xs font-bold text-[#8E6722]">
              {ACCOUNT_TYPE_LABELS[user.account_type]}
            </span>
            <h2 className="mt-3 text-2xl font-extrabold text-[#131E26]">
              إعدادات الحساب والملف الشخصي
            </h2>
          </div>

          <div className="rounded-2xl bg-[#FAF7F2] px-4 py-2 text-xs text-[#78828A]">
            البريد المسجل: <strong className="font-mono text-[#131E26]">{user.email}</strong>
          </div>
        </div>

        {successText && (
          <div
            role="status"
            className="mt-6 rounded-2xl bg-[#E8F6EF] p-4 text-xs font-bold text-[#136F48]"
          >
            {successText}
          </div>
        )}

        {errorText && (
          <div
            role="alert"
            className="mt-6 rounded-2xl bg-red-50 p-4 text-xs font-bold text-red-700"
          >
            {errorText}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-6" noValidate>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Input
              label="الاسم الكامل"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={fieldErrors.name?.[0]}
            />

            <Input
              label="رقم الهاتف المصري"
              required
              dir="ltr"
              placeholder="010xxxxxxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={fieldErrors.phone?.[0]}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Input
              label="رقم واتساب للتواصل"
              dir="ltr"
              placeholder="010xxxxxxxx"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              error={fieldErrors.whatsapp_number?.[0]}
            />

            {showCompanyNameField && (
              <Input
                label={
                  isCompanyUser
                    ? 'اسم الشركة العقارية'
                    : 'اسم المكتب / الشركة'
                }
                required={isCompanyUser || isBrokerUser}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                error={fieldErrors.company_name?.[0]}
              />
            )}
          </div>

          {isBrokerUser && (
            <div className="rounded-2xl border border-[#EFE7DA] bg-[#FAF7F2] p-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFE7DA] text-[#9F7753]">
                    <Building2 className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-[#131E26]">
                      تفعيل هوية مكتب / شركة باسمك
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#5C5855]">
                      اختياري للوسطاء: عند التفعيل يمكنك إضافة اسم المكتب، الشعار، وصفحة عامة مخصصة لعرض وحداتك ومشاريعك.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={brokerIdentityEnabled}
                  aria-label="تفعيل هوية مكتب أو شركة باسمك"
                  onClick={handleToggleBrokerIdentity}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-[#B08D57] ${
                    brokerIdentityEnabled ? 'bg-[#B08D57]' : 'bg-[#D6CFC5]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      brokerIdentityEnabled ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {brokerIdentityEnabled && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE7DA] pt-4">
                  <p className="text-xs font-semibold text-[#5C5855]">
                    {hasExistingCompany
                      ? 'هوية مكتبك مفعّلة ويمكنك تعديل الشعار والبيانات في أي وقت.'
                      : 'أكمل إعداد الشعار والنبذة ورابط صفحتك من صفحة هوية المكتب.'}
                  </p>
                  <Link
                    href="/dashboard/company"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A] px-4 py-2 text-xs font-bold text-[#FAF7F2] transition hover:bg-[#B08D57]"
                  >
                    <span>إعداد هوية المكتب والشعار</span>
                    <span aria-hidden="true">←</span>
                  </Link>
                </div>
              )}
            </div>
          )}

          {isCompanyUser && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EFE7DA] bg-[#FAF7F2] p-5">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFE7DA] text-[#9F7753]">
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-[#131E26]">هوية الشركة والواجهة العامة</p>
                  <p className="text-xs text-[#5C5855]">
                    إدارة الشعار، الغلاف، الفروع، والمشاريع العقارية من صفحة هوية الشركة.
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard/company"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#9F7753] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#8A6346]"
              >
                <span>إدارة هوية الشركة</span>
                <span aria-hidden="true">←</span>
              </Link>
            </div>
          )}

          <div className="rounded-2xl bg-[#FAF7F2] p-5 space-y-4">
            <div>
              <span className="text-xs font-bold text-[#C59B4E]">تحديث كلمة المرور</span>
              <p className="text-xs text-[#78828A]">
                اترك حقول كلمة المرور فارغة إذا لم ترغب في تغييرها.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                type="password"
                dir="ltr"
                className="bg-white"
                label="كلمة المرور الحالية"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                error={fieldErrors.current_password?.[0]}
              />

              <Input
                type="password"
                dir="ltr"
                className="bg-white"
                label="كلمة المرور الجديدة"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                error={fieldErrors.password?.[0]}
              />

              <Input
                type="password"
                dir="ltr"
                className="bg-white"
                label="تأكيد كلمة المرور الجديدة"
                value={passwordConfirmation}
                onChange={(e) => setPasswordConfirmation(e.target.value)}
                error={fieldErrors.password_confirmation?.[0]}
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="gold" size="lg" isLoading={isSaving}>
              حفظ التعديلات
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
