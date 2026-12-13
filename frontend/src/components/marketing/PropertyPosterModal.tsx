'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  PropertyPosterModal,
  type PosterCompanyInfo,
  type PosterFormat,
  type PosterPropertyInput,
  type PropertyPosterModalProps,
} from '@/components/portal/PropertyPosterModal';
import type { PublicProperty } from '@/types/api';

export { PropertyPosterModal };
export type {
  PosterCompanyInfo,
  PosterFormat,
  PosterPropertyInput,
  PropertyPosterModalProps,
};

interface PropertyPosterTriggerButtonProps {
  property: PosterPropertyInput;
  company?: PosterCompanyInfo | null;
  restrictToPrivileged?: boolean;
  label?: string;
  className?: string;
}

export function PropertyPosterTriggerButton({
  property,
  company,
  restrictToPrivileged = false,
  label = 'تحميل بوستر تسويقي',
  className,
}: PropertyPosterTriggerButtonProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [open, setOpen] = useState(false);

  if (restrictToPrivileged) {
    if (isLoading || !isAuthenticated || !user) return null;
    const isPrivileged =
      user.role === 'admin' ||
      user.account_type === 'company' ||
      user.account_type === 'broker';
    if (!isPrivileged) return null;
  }

  const publicProp = property as PublicProperty;
  const derivedCompany: PosterCompanyInfo | null =
    company ??
    (publicProp.company
      ? {
          name: publicProp.company.name,
          logo_url: publicProp.company.logo_url ?? null,
        }
      : null);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ||
          'inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[#B08D57]/50 bg-[#EFE7DA]/80 px-4 py-2 text-xs font-extrabold text-[#2B2B2B] transition hover:bg-[#B08D57] hover:text-white'
        }
      >
        <span aria-hidden="true">🖼️</span>
        <span>{label}</span>
      </button>

      {open && (
        <PropertyPosterModal
          property={property}
          company={derivedCompany}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
