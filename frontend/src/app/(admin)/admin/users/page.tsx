'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { User, UserRole, UserStatus } from '@/types/api';
import {
  getAdminExportCsvUrl,
  getAdminUsers,
  resetAdminUserPassword,
  updateAdminUserAutoPublish,
  updateAdminUserRole,
  updateAdminUserStatus,
} from '@/lib/api/admin';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  AccountTypeBadge,
  UserStatusBadge,
} from '@/components/dashboard/StatusBadges';
import { ApiError } from '@/lib/api/client';
import { formatDateAr } from '@/lib/utils/format';
import { buildWhatsappUrl } from '@/lib/utils/media';

function generateReadablePassword(length = 10): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$';
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function isUserOnline(lastSeenAt?: string | null): boolean {
  if (!lastSeenAt) return false;
  const diffMs = Date.now() - new Date(lastSeenAt).getTime();
  return diffMs <= 5 * 60 * 1000;
}

function buildUserWhatsappUrl(phone: string, name: string): string {
  return buildWhatsappUrl(
    phone,
    `مرحباً ${name}، معك إدارة منصة ريزيدنزا العقارية بسوهاج:`
  );
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [role, setRole] = useState<UserRole | ''>('');
  const [status, setStatus] = useState<UserStatus | ''>('');
  const [q, setQ] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [togglingAutoPublishId, setTogglingAutoPublishId] = useState<number | null>(null);

  // Reset Password Modal state
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [tempPassword, setTempPassword] = useState('');
  const [savedTempPassword, setSavedTempPassword] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);

  useEffect(() => {
    if (!resetTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setResetTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resetTarget]);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setErrorText(null);
    try {
      const res = await getAdminUsers({
        role,
        status,
        q: q.trim() || undefined,
        per_page: 40,
      });
      setUsers(res.data ?? []);
      setTotal(res.meta?.total ?? (res.data ?? []).length);
    } catch (error) {
      setErrorText(
        error instanceof ApiError ? error.message : 'تعذر تحميل قائمة المستخدمين.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [role, status, q]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleToggleStatus = async (targetUser: User) => {
    setFeedback(null);
    setErrorText(null);
    const nextStatus: UserStatus =
      targetUser.status === 'active' ? 'suspended' : 'active';

    try {
      await updateAdminUserStatus(targetUser.id, {
        status: nextStatus,
        is_active: nextStatus === 'active',
      });
      setFeedback(
        `تم تحديث حالة حساب (${targetUser.name}) إلى ${
          nextStatus === 'active' ? 'نشط' : 'موقوف'
        }.`
      );
      await loadUsers();
    } catch (error) {
      setErrorText(
        error instanceof ApiError ? error.message : 'تعذر تحديث حالة المستخدم.'
      );
    }
  };

  const handleToggleRole = async (targetUser: User) => {
    setFeedback(null);
    setErrorText(null);
    const nextRole: UserRole = targetUser.role === 'admin' ? 'user' : 'admin';

    try {
      await updateAdminUserRole(targetUser.id, nextRole);
      setFeedback(
        `تم تحديث صلاحية (${targetUser.name}) إلى ${
          nextRole === 'admin' ? 'مدير منصة (Admin)' : 'مستخدم عادي'
        }.`
      );
      await loadUsers();
    } catch (error) {
      setErrorText(
        error instanceof ApiError ? error.message : 'تعذر تحديث صلاحية المستخدم.'
      );
    }
  };

  const handleToggleAutoPublish = async (targetUser: User) => {
    setFeedback(null);
    setErrorText(null);
    const nextValue = !Boolean(targetUser.can_auto_publish);
    setTogglingAutoPublishId(targetUser.id);

    try {
      await updateAdminUserAutoPublish(targetUser.id, nextValue);
      setUsers((prev) =>
        prev.map((item) =>
          item.id === targetUser.id ? { ...item, can_auto_publish: nextValue } : item
        )
      );
      setFeedback(
        nextValue
          ? `تم تفعيل النشر المباشر لحساب (${targetUser.name}).`
          : `تم إيقاف النشر المباشر لحساب (${targetUser.name}).`
      );
    } catch (error) {
      setErrorText(
        error instanceof ApiError
          ? error.message
          : 'تعذر تحديث صلاحية النشر المباشر.'
      );
    } finally {
      setTogglingAutoPublishId(null);
    }
  };

  const openResetModal = (targetUser: User) => {
    setResetTarget(targetUser);
    setTempPassword('');
    setSavedTempPassword(null);
    setResetError(null);
    setCopiedPassword(false);
  };

  const handleCopyPassword = async (pwd: string) => {
    try {
      await navigator.clipboard.writeText(pwd);
      setCopiedPassword(true);
      window.setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      setResetError('تعذر النسخ التلقائي. يمكنك تحديد كلمة المرور ونسخها يدوياً.');
    }
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    const trimmed = tempPassword.trim();
    if (trimmed.length < 8) {
      setResetError('كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
      return;
    }

    setIsResettingPassword(true);
    setResetError(null);
    setFeedback(null);
    try {
      const res = await resetAdminUserPassword(resetTarget.id, { password: trimmed });
      const finalPwd = res.data?.temporary_password || trimmed;
      setSavedTempPassword(finalPwd);
      setTempPassword(finalPwd);
      setFeedback(`تم إعادة تعيين كلمة المرور لحساب (${resetTarget.name}) بنجاح.`);
    } catch (error) {
      setResetError(
        error instanceof ApiError ? error.message : 'تعذر إعادة تعيين كلمة المرور.'
      );
    } finally {
      setIsResettingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 shadow-ambient">
        <div>
          <span className="text-xs font-bold text-[#9F7753]">
            حوكمة الأعضاء والصلاحيات الإدارية
          </span>
          <h2 className="text-2xl font-extrabold text-[#403E3D]">
            إدارة الحسابات والصلاحيات ({total})
          </h2>
        </div>

        <a
          href={getAdminExportCsvUrl('users')}
          className="rounded-full bg-[#F3EAD8] px-5 py-2.5 text-xs font-bold text-[#403E3D] transition hover:bg-[#CEB38F]/60"
        >
          ⬇ تصدير المستخدمين CSV
        </a>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-3xl bg-white p-5 shadow-ambient sm:grid-cols-3">
        <input
          type="search"
          placeholder="بحث بالاسم أو البريد أو الهاتف..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="rounded-2xl border border-[#403E3D]/15 bg-[#FAF7F2] px-4 py-2.5 text-xs font-semibold text-[#403E3D] focus:border-[#9F7753] focus:bg-white focus:outline-none"
        />

        <select
          aria-label="تصفية حسب الصلاحية"
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole | '')}
          className="rounded-2xl border border-[#403E3D]/15 bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#403E3D] focus:outline-none"
        >
          <option value="">كل الأدوار (مدير / معلن)</option>
          <option value="user">معلن / عضو (user)</option>
          <option value="admin">مدير منصة (admin)</option>
        </select>

        <select
          aria-label="تصفية حسب حالة الحساب"
          value={status}
          onChange={(e) => setStatus(e.target.value as UserStatus | '')}
          className="rounded-2xl border border-[#403E3D]/15 bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#403E3D] focus:outline-none"
        >
          <option value="">كل الحالات (نشط / موقوف)</option>
          <option value="active">نشط</option>
          <option value="suspended">موقوف</option>
        </select>
      </div>

      {feedback && (
        <div className="rounded-2xl bg-[#E8F6EF] p-4 text-xs font-bold text-[#136F48]">
          {feedback}
        </div>
      )}
      {errorText && (
        <div className="rounded-2xl bg-red-50 p-4 text-xs font-bold text-red-700">
          {errorText}
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-hidden rounded-3xl bg-white shadow-ambient">
        {isLoading ? (
          <div className="p-12 text-center text-xs font-bold text-[#7D7772]">
            جارٍ تحميل الحسابات...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-[#FAF7F2] text-[#5C5855]">
                <tr>
                  <th className="px-5 py-3.5 text-start font-bold">المستخدم والتواجد</th>
                  <th className="px-5 py-3.5 text-start font-bold">البريد والهاتف</th>
                  <th className="px-5 py-3.5 text-start font-bold">النوع والدور</th>
                  <th className="px-5 py-3.5 text-start font-bold">الحالة</th>
                  <th className="px-5 py-3.5 text-center font-bold">نشر مباشر</th>
                  <th className="px-5 py-3.5 text-end font-bold">إجراءات التحكم</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#403E3D]/10">
                {users.map((u) => {
                  const online = isUserOnline(u.last_seen_at);
                  const isSelf = currentUser?.id === u.id;

                  return (
                    <tr key={u.id} className="hover:bg-[#FAF7F2]/60">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            title={online ? 'متواجد الآن' : 'غير متصل'}
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                              online ? 'bg-[#16A34A]' : 'bg-gray-300'
                            }`}
                          />
                          <div>
                            <p className="font-extrabold text-[#403E3D]">
                              {u.name} {isSelf && '(أنت)'}
                            </p>
                            {u.company_name && (
                              <p className="text-[11px] text-[#9F7753]">{u.company_name}</p>
                            )}
                            {u.created_at && (
                              <p className="text-[10px] text-[#7D7772] tabular-nums-west">
                                {formatDateAr(u.created_at)}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 tabular-nums-west">
                        <p className="font-semibold text-[#403E3D]">{u.email}</p>
                        <p className="text-[11px] text-[#5C5855]" dir="ltr">
                          {u.phone}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <AccountTypeBadge accountType={u.account_type} />
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              u.role === 'admin'
                                ? 'bg-[#403E3D] text-[#CEB38F]'
                                : 'bg-[#FAF7F2] text-[#5C5855]'
                            }`}
                          >
                            {u.role === 'admin' ? '🛡️ أدمن' : 'مستخدم'}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <UserStatusBadge status={u.status} />
                      </td>

                      <td className="px-5 py-4 text-center">
                        {u.role === 'admin' ? (
                          <span className="inline-flex items-center rounded-full bg-[#E8F6EF] px-2.5 py-0.5 text-[10px] font-bold text-[#136F48]">
                            تلقائي (أدمن)
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={Boolean(u.can_auto_publish)}
                              aria-label={`تفعيل النشر المباشر لحساب ${u.name}`}
                              disabled={togglingAutoPublishId === u.id}
                              onClick={() => void handleToggleAutoPublish(u)}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 disabled:opacity-60 ${
                                u.can_auto_publish ? 'bg-[#136F48]' : 'bg-[#D6CFC5]'
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                  u.can_auto_publish ? '-translate-x-6' : '-translate-x-1'
                                }`}
                              />
                            </button>
                            <span
                              className={`text-[10px] font-bold ${
                                u.can_auto_publish ? 'text-[#136F48]' : 'text-[#7D7772]'
                              }`}
                            >
                              {u.can_auto_publish ? 'مفعّل' : 'مراجعة'}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {u.phone && (
                            <a
                              href={buildUserWhatsappUrl(u.whatsapp_number || u.phone, u.name)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-full bg-[#E8F6EF] px-3 py-1.5 text-[11px] font-bold text-[#136F48] transition hover:bg-[#136F48] hover:text-white"
                            >
                              واتساب
                            </a>
                          )}

                          {!isSelf && u.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => openResetModal(u)}
                              className="cursor-pointer rounded-full border border-[#CEB38F]/70 bg-[#FAF7F2] px-3 py-1.5 text-[11px] font-bold text-[#403E3D] transition hover:border-[#9F7753] hover:bg-[#9F7753] hover:text-white"
                            >
                              إعادة تعيين كلمة المرور
                            </button>
                          )}

                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleRole(u)}
                                className="cursor-pointer rounded-full bg-[#F3EAD8] px-3 py-1.5 text-[11px] font-bold text-[#403E3D] transition hover:bg-[#9F7753] hover:text-white"
                              >
                                {u.role === 'admin' ? 'سحب صلاحية الأدمن' : 'ترقية لأدمن'}
                              </button>

                              <button
                                type="button"
                                onClick={() => handleToggleStatus(u)}
                                className={`cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                                  u.status === 'active'
                                    ? 'bg-red-50 text-red-700 hover:bg-red-100'
                                    : 'bg-[#136F48] text-white hover:bg-[#0F5939]'
                                }`}
                              >
                                {u.status === 'active' ? 'إيقاف الحساب' : 'تفعيل الحساب'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reset User Password RTL Modal */}
      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="إعادة تعيين كلمة المرور"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResetTarget(null);
          }}
          className="motion-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="motion-modal-panel relative w-full max-w-md rounded-3xl bg-white p-6 shadow-ambient-lg sm:p-7">
            <div className="flex items-start justify-between gap-3 border-b border-[#403E3D]/10 pb-4">
              <div>
                <span className="text-xs font-bold text-[#9F7753]">أمان الحسابات</span>
                <h3 className="mt-0.5 text-lg font-extrabold text-[#403E3D]">
                  إعادة تعيين كلمة المرور
                </h3>
                <p className="mt-1 text-xs text-[#5C5855]">
                  {resetTarget.name} — <span dir="ltr">{resetTarget.email}</span>
                </p>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setResetTarget(null)}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FAF7F2] text-xs font-bold text-[#403E3D] transition hover:bg-[#403E3D] hover:text-white"
              >
                ×
              </button>
            </div>

            {savedTempPassword ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl bg-[#E8F6EF] p-4 text-xs font-bold text-[#136F48]">
                  تم تحديث كلمة المرور بنجاح وإلغاء جميع جلسات الدخول النشطة للمستخدم.
                </div>

                <div className="rounded-2xl border border-[#CEB38F]/50 bg-[#FAF7F2] p-4 text-center">
                  <span className="block text-[11px] font-bold text-[#7D7772]">
                    كلمة المرور المؤقتة الجديدة
                  </span>
                  <p
                    dir="ltr"
                    className="mt-1.5 font-mono text-lg font-extrabold tracking-wider text-[#403E3D] select-all"
                  >
                    {savedTempPassword}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyPassword(savedTempPassword)}
                    className="flex-1 cursor-pointer rounded-full bg-[#403E3D] px-4 py-2.5 text-xs font-extrabold text-[#FAF7F2] transition hover:bg-[#9F7753]"
                  >
                    {copiedPassword ? 'تم النسخ ✓' : 'نسخ الباسورد'}
                  </button>

                  {resetTarget.phone && (
                    <a
                      href={buildWhatsappUrl(
                        resetTarget.whatsapp_number || resetTarget.phone,
                        `مرحباً ${resetTarget.name}، تم إعادة تعيين كلمة المرور لحسابك في منصة ريزيدنزا.\nكلمة المرور المؤقتة: ${savedTempPassword}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 rounded-full bg-[#136F48] px-4 py-2.5 text-center text-xs font-extrabold text-white transition hover:bg-[#0F5939]"
                    >
                      إرسال عبر واتساب
                    </a>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="w-full cursor-pointer rounded-full border border-[#403E3D]/15 bg-[#FAF7F2] py-2.5 text-xs font-bold text-[#403E3D] transition hover:bg-[#F3EAD8]"
                >
                  إغلاق
                </button>
              </div>
            ) : (
              <form onSubmit={handleConfirmResetPassword} className="mt-5 space-y-4">
                {resetError && (
                  <div
                    role="alert"
                    className="rounded-2xl bg-red-50 p-3 text-xs font-bold text-red-700"
                  >
                    {resetError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="admin-reset-password-input"
                    className="block text-xs font-bold text-[#403E3D]"
                  >
                    كلمة المرور المؤقتة الجديدة (8 أحرف على الأقل)
                  </label>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      id="admin-reset-password-input"
                      type="text"
                      dir="ltr"
                      required
                      minLength={8}
                      value={tempPassword}
                      onChange={(e) => {
                        setTempPassword(e.target.value);
                        if (resetError) setResetError(null);
                      }}
                      placeholder="مثال: Resi2026!@"
                      className="w-full rounded-2xl border border-[#403E3D]/15 bg-[#FAF7F2] px-4 py-2.5 font-mono text-xs font-bold text-[#403E3D] focus:border-[#9F7753] focus:bg-white focus:outline-none"
                    />
                    {tempPassword && (
                      <button
                        type="button"
                        onClick={() => void handleCopyPassword(tempPassword)}
                        className="shrink-0 cursor-pointer rounded-full border border-[#CEB38F]/70 bg-white px-3 py-2 text-[11px] font-bold text-[#403E3D] transition hover:bg-[#F3EAD8]"
                      >
                        {copiedPassword ? 'تم ✓' : 'نسخ الباسورد'}
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const pwd = generateReadablePassword(10);
                    setTempPassword(pwd);
                    setResetError(null);
                    setCopiedPassword(false);
                  }}
                  className="w-full cursor-pointer rounded-full border border-[#9F7753]/50 bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#9F7753] transition hover:bg-[#F3EAD8]"
                >
                  توليد باسورد عشوائي (10 أحرف)
                </button>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={isResettingPassword}
                    className="flex-1 cursor-pointer rounded-full bg-[#9F7753] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#8A6346] disabled:opacity-50"
                  >
                    {isResettingPassword ? 'جارٍ التحديث...' : 'تأكيد إعادة التعيين'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="cursor-pointer rounded-full border border-[#403E3D]/15 bg-[#FAF7F2] px-5 py-2.5 text-xs font-bold text-[#403E3D] transition hover:bg-[#F3EAD8]"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
