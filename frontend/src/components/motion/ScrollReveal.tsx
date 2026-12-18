'use client';

import React from 'react';

export interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}

/**
 * Renders content immediately visible with zero pop-in from blank space.
 * Kept as a lightweight structural wrapper so callers stay clean.
 */
export function ScrollReveal({ children, className = '' }: ScrollRevealProps) {
  return <div className={className}>{children}</div>;
}
