'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { TransactionType } from '@/types/api';
import { useAuth } from '@/lib/auth/AuthContext';

export const FAVORITES_STORAGE_KEY = 'residenza_favorites';

export interface FavoriteItem {
  id: number;
  slug: string;
  title_ar: string;
  price_egp?: number | string | null;
  area_name?: string | null;
  area_sqm?: number | string | null;
  thumbnail_url?: string | null;
  transaction_type?: TransactionType;
  reference_code?: string;
  category_name?: string | null;
  added_at?: string;
}

interface FavoritesContextValue {
  items: FavoriteItem[];
  count: number;
  hydrated: boolean;
  isFavorite: (idOrSlug: number | string) => boolean;
  toggleFavorite: (item: FavoriteItem) => void;
  removeFavorite: (idOrSlug: number | string) => void;
  clearFavorites: () => void;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

function parseStoredFavorites(raw: string | null): FavoriteItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is FavoriteItem =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        typeof entry.id === 'number' &&
        typeof entry.slug === 'string' &&
        entry.slug.trim().length > 0
    );
  } catch {
    return [];
  }
}

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [items, setItems] = useState<FavoriteItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const userStorageKey =
    isAuthenticated && user?.id ? `${FAVORITES_STORAGE_KEY}_user_${user.id}` : null;

  useEffect(() => {
    try {
      const guestItems = parseStoredFavorites(
        window.localStorage.getItem(FAVORITES_STORAGE_KEY)
      );
      if (userStorageKey) {
        const userItems = parseStoredFavorites(
          window.localStorage.getItem(userStorageKey)
        );
        const mergedMap = new Map<number, FavoriteItem>();
        for (const item of [...userItems, ...guestItems]) {
          mergedMap.set(item.id, item);
        }
        setItems(Array.from(mergedMap.values()));
      } else {
        setItems(guestItems);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, [userStorageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const serialized = JSON.stringify(items);
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, serialized);
      if (userStorageKey) {
        window.localStorage.setItem(userStorageKey, serialized);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated, userStorageKey]);

  const isFavorite = useCallback(
    (idOrSlug: number | string) =>
      items.some(
        (entry) =>
          entry.id === idOrSlug ||
          entry.slug === String(idOrSlug) ||
          String(entry.id) === String(idOrSlug)
      ),
    [items]
  );

  const toggleFavorite = useCallback((item: FavoriteItem) => {
    setItems((prev) => {
      const exists = prev.some(
        (entry) => entry.id === item.id || entry.slug === item.slug
      );
      if (exists) {
        return prev.filter(
          (entry) => entry.id !== item.id && entry.slug !== item.slug
        );
      }
      return [
        {
          ...item,
          added_at: item.added_at || new Date().toISOString(),
        },
        ...prev,
      ];
    });
  }, []);

  const removeFavorite = useCallback((idOrSlug: number | string) => {
    setItems((prev) =>
      prev.filter(
        (entry) =>
          entry.id !== idOrSlug &&
          entry.slug !== String(idOrSlug) &&
          String(entry.id) !== String(idOrSlug)
      )
    );
  }, []);

  const clearFavorites = useCallback(() => {
    setItems([]);
  }, []);

  const value = useMemo<FavoritesContextValue>(
    () => ({
      items,
      count: items.length,
      hydrated,
      isFavorite,
      toggleFavorite,
      removeFavorite,
      clearFavorites,
    }),
    [items, hydrated, isFavorite, toggleFavorite, removeFavorite, clearFavorites]
  );

  return (
    <FavoritesContext.Provider value={value}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites(): FavoritesContextValue {
  const ctx = useContext(FavoritesContext);
  if (!ctx) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return ctx;
}
