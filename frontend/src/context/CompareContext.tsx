'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { TransactionType } from '@/types/api';

export const COMPARE_STORAGE_KEY = 'residenza_compare_ids';
export const MAX_COMPARE_ITEMS = 3;

export interface CompareItem {
  id: number;
  slug: string;
  title_ar: string;
  price_egp?: number | string | null;
  area_name?: string | null;
  thumbnail_url?: string | null;
  transaction_type?: TransactionType;
}

interface CompareContextValue {
  items: CompareItem[];
  toggleCompare: (item: CompareItem) => void;
  removeFromCompare: (idOrSlug: number | string) => void;
  clearCompare: () => void;
  isInCompare: (idOrSlug: number | string) => boolean;
  toastMessage: string | null;
  dismissToast: () => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CompareItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(COMPARE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const valid = parsed
            .filter(
              (entry): entry is CompareItem =>
                Boolean(entry) &&
                typeof entry === 'object' &&
                typeof entry.id === 'number' &&
                typeof entry.slug === 'string' &&
                entry.slug.trim().length > 0
            )
            .slice(0, MAX_COMPARE_ITEMS);
          setItems(valid);
        }
      }
    } catch {
      // Ignore malformed storage entries
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  }, []);

  const dismissToast = useCallback(() => {
    setToastMessage(null);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  const isInCompare = useCallback(
    (idOrSlug: number | string) =>
      items.some(
        (entry) =>
          entry.id === idOrSlug ||
          entry.slug === String(idOrSlug) ||
          String(entry.id) === String(idOrSlug)
      ),
    [items]
  );

  const removeFromCompare = useCallback((idOrSlug: number | string) => {
    setItems((prev) =>
      prev.filter(
        (entry) =>
          entry.id !== idOrSlug &&
          entry.slug !== String(idOrSlug) &&
          String(entry.id) !== String(idOrSlug)
      )
    );
  }, []);

  const clearCompare = useCallback(() => {
    setItems([]);
  }, []);

  const toggleCompare = useCallback(
    (item: CompareItem) => {
      setItems((prev) => {
        const exists = prev.some(
          (entry) => entry.id === item.id || entry.slug === item.slug
        );
        if (exists) {
          return prev.filter(
            (entry) => entry.id !== item.id && entry.slug !== item.slug
          );
        }
        if (prev.length >= MAX_COMPARE_ITEMS) {
          showToast('الحد الأقصى للمقارنة 3 عقارات فقط');
          return prev;
        }
        return [...prev, item];
      });
    },
    [showToast]
  );

  const value = useMemo<CompareContextValue>(
    () => ({
      items,
      toggleCompare,
      removeFromCompare,
      clearCompare,
      isInCompare,
      toastMessage,
      dismissToast,
    }),
    [
      items,
      toggleCompare,
      removeFromCompare,
      clearCompare,
      isInCompare,
      toastMessage,
      dismissToast,
    ]
  );

  return (
    <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
  );
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error('useCompare must be used within a CompareProvider');
  }
  return ctx;
}
