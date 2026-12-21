'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { API_BASE_URL } from '@/lib/api/client';

const VISITOR_ID_KEY = 'residenza_vid';

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_KEY);
    if (existing && existing.length <= 64) {
      return existing;
    }

    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;

    window.localStorage.setItem(VISITOR_ID_KEY, generated);
    return generated;
  } catch {
    return `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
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
  const lastTrackedRef = useRef<{ path: string; ts: number } | null>(null);

  useEffect(() => {
    if (!pathname) return;
    if (pathname === '/admin' || pathname.startsWith('/admin/')) return;

    const now = Date.now();
    if (
      lastTrackedRef.current &&
      lastTrackedRef.current.path === pathname &&
      now - lastTrackedRef.current.ts < 1500
    ) {
      return;
    }
    lastTrackedRef.current = { path: pathname, ts: now };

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
