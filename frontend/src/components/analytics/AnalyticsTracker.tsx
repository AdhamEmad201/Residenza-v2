'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { API_BASE_URL, getCookie } from '@/lib/api/client';

const VISITOR_ID_KEY = 'residenza_vid';
const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

// Module-level memory fallback & StrictMode remount deduplication
let cachedVisitorId: string | null = null;
let lastModuleTracked: { path: string; ts: number } | null = null;

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

function persistVisitorId(vid: string): void {
  cachedVisitorId = vid;
  try {
    window.localStorage.setItem(VISITOR_ID_KEY, vid);
  } catch {
    // Ignore private-mode localStorage errors
  }
  try {
    if (typeof document !== 'undefined') {
      const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${VISITOR_ID_KEY}=${encodeURIComponent(vid)}; Max-Age=${VISITOR_COOKIE_MAX_AGE}; Path=/; SameSite=Lax${secureFlag}`;
    }
  } catch {
    // Ignore cookie errors
  }
}

function getOrCreateVisitorId(): string {
  // 1. Try localStorage
  try {
    const fromStorage = window.localStorage.getItem(VISITOR_ID_KEY);
    if (fromStorage && fromStorage.length <= 64) {
      persistVisitorId(fromStorage);
      return fromStorage;
    }
  } catch {
    // Ignore
  }

  // 2. Fallback to cookie (keeps 1 unique visitor even if localStorage is cleared/blocked)
  const fromCookie = getCookie(VISITOR_ID_KEY);
  if (fromCookie && fromCookie.length <= 64) {
    persistVisitorId(fromCookie);
    return fromCookie;
  }

  // 3. Fallback to in-memory cache for current SPA session
  if (cachedVisitorId) {
    return cachedVisitorId;
  }

  // 4. Generate once and persist to both localStorage and cookie
  const generated = generateUuid();
  persistVisitorId(generated);
  return generated;
}

function detectDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|kindle/.test(ua)) {
    return 'tablet';
  }
  if (/mobile|iphone|ipod|android.*mobile|windows phone/.test(ua) || window.innerWidth < 768) {
    return 'mobile';
  }
  if (window.innerWidth < 1024) {
    return 'tablet';
  }
  return 'desktop';
}

export function AnalyticsTracker() {
  const pathname = usePathname();
  const lastTrackedPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname) return;
    if (pathname === '/admin' || pathname.startsWith('/admin/')) return;

    // 1. Skip if same pathname already tracked in this component instance (prevents re-render double-hits)
    if (lastTrackedPathRef.current === pathname) {
      return;
    }

    // 2. Skip if React StrictMode remounted immediately for the same pathname
    const now = Date.now();
    if (
      lastModuleTracked &&
      lastModuleTracked.path === pathname &&
      now - lastModuleTracked.ts < 3000
    ) {
      lastTrackedPathRef.current = pathname;
      return;
    }

    lastTrackedPathRef.current = pathname;
    lastModuleTracked = { path: pathname, ts: now };

    const visitorId = getOrCreateVisitorId();
    const payload = JSON.stringify({
      visitor_id: visitorId,
      path: pathname,
      referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
      device_type: detectDeviceType(),
    });

    const url = `${API_BASE_URL}/analytics/track`;

    // Fire-and-forget non-blocking tracking; never throws or logs console errors
    try {
      void fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        credentials: 'include',
        keepalive: true,
        body: payload,
      }).catch(() => {
        // Ignore network/tracking failures silently
      });
    } catch {
      // Ignore silently
    }
  }, [pathname]);

  return null;
}
