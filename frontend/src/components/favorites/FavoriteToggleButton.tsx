'use client';

import React from 'react';
import { useFavorites, type FavoriteItem } from '@/context/FavoritesContext';

export interface FavoriteToggleButtonProps {
  item: FavoriteItem;
  variant?: 'card' | 'compact' | 'detail';
  className?: string;
}

export function FavoriteToggleButton({
  item,
  variant = 'card',
  className = '',
}: FavoriteToggleButtonProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const active = isFavorite(item.id) || isFavorite(item.slug);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(item);
  };

  const baseStyles =
    variant === 'compact'
      ? 'inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition active:scale-[0.97]'
      : variant === 'detail'
        ? 'inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition active:scale-[0.98]'
        : 'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition active:scale-[0.97]';

  const stateStyles = active
    ? 'border border-[#9F7753] bg-[#9F7753] text-white shadow-xs hover:bg-[#8A6346]'
    : 'border border-[#CEB38F]/65 bg-[#FAF7F2] text-[#403E3D] hover:border-[#9F7753] hover:bg-[#F3EAD8]';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={active}
      aria-label={active ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
      title={active ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
      className={`${baseStyles} ${stateStyles} ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={variant === 'detail' ? 'h-4 w-4 shrink-0' : 'h-3.5 w-3.5 shrink-0'}
      >
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
      {variant !== 'compact' && (
        <span className="whitespace-nowrap">
          {active ? 'محفوظة' : 'المفضلة'}
        </span>
      )}
    </button>
  );
}
