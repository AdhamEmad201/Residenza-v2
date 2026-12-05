import React from 'react';
import { Container } from '@/components/layout/Container';

export default function Loading() {
  return (
    <div className="py-12 lg:py-16">
      <Container>
        <div className="space-y-8 animate-pulse">
          <div className="h-44 w-full rounded-3xl bg-[#F3EAD8]/70" />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="space-y-3 rounded-3xl border border-[#CEB38F]/25 bg-white p-4 shadow-ambient"
              >
                <div className="h-48 w-full rounded-2xl bg-[#F3EAD8]/80" />
                <div className="h-4 w-3/4 rounded-full bg-[#F3EAD8]" />
                <div className="h-3 w-1/2 rounded-full bg-[#FAF7F2]" />
                <div className="h-6 w-1/3 rounded-full bg-[#F3EAD8]/80" />
              </div>
            ))}
          </div>
        </div>
      </Container>
    </div>
  );
}
