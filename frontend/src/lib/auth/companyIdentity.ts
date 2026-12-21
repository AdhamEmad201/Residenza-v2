import type { User } from '@/types/api';

const BROKER_IDENTITY_STORAGE_PREFIX = 'residenza_broker_company_identity_';
export const BROKER_IDENTITY_EVENT = 'residenza:broker-identity-changed';

export function isIndividualAccount(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'admin') return false;
  const type = String(user.account_type || '');
  return type === 'individual' || type === 'owner';
}

export function isBrokerAccount(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'admin') return false;
  return user.account_type === 'broker';
}

export function isCompanyOrDeveloperAccount(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const type = String(user.account_type || '');
  return type === 'company' || type === 'developer';
}

export function canAccessCompanyIdentity(user: User | null | undefined): boolean {
  if (!user) return false;
  return !isIndividualAccount(user);
}

export function getBrokerIdentityPreference(userId: number): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(`${BROKER_IDENTITY_STORAGE_PREFIX}${userId}`) === '1';
  } catch {
    return false;
  }
}

export function setBrokerIdentityPreference(userId: number, enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${BROKER_IDENTITY_STORAGE_PREFIX}${userId}`;
    if (enabled) {
      window.localStorage.setItem(key, '1');
    } else {
      window.localStorage.removeItem(key);
    }
    window.dispatchEvent(
      new CustomEvent(BROKER_IDENTITY_EVENT, {
        detail: { userId, enabled },
      })
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
