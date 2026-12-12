'use client';

import React from 'react';
import { useCompare, type CompareItem } from '@/context/CompareContext';

export interface CompareToggleButtonProps {
  item: CompareItem;
  variant?: 'card' | 'compact' | 'detail';
  className?: string;
}

export function CompareToggleButton({
  item,
  variant = 'card',
  className = '',
}: CompareToggleButtonProps) {
  const { isInCompare, toggleCompare } = useCompare();
  const active = isInCompare(item.id) || isInCompare(item.slug);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    toggleCompare(item);
  };

  const baseStyles =
    variant === 'compact'
      ? 'inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition active:scale-[0.97]'
      : variant === 'detail'
        ? 'inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition active:scale-[0.98]'
        : 'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition active:scale-[0.97]';

  const stateStyles = active
    ? 'border border-[#B08D57] bg-[#B08D57] text-white shadow-xs hover:bg-[#9F7753]'
    : 'border border-[#CEB38F]/65 bg-[#F8F6F2] text-[#2B2B2B] hover:border-[#B08D57] hover:bg-[#EFE7DA]';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={active}
      title={active ? 'إزالة من المقارنة' : 'أضف للمقارنة'}
      className={`${baseStyles} ${stateStyles} ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={variant === 'detail' ? 'h-4 w-4 shrink-0' : 'h-3.5 w-3.5 shrink-0'}
      >
        <path d="M8 3 4 7l4 4" />
        <path d="M4 7h16" />
        <path d="m16 21 4-4-4-4" />
        <path d="M20 17H4" />
      </svg>
      <span className="whitespace-nowrap">
        {active ? 'في المقارنة' : variant === 'compact' ? 'قارن' : 'أضف للمقارنة'}
      </span>
    </button>
  );
}
