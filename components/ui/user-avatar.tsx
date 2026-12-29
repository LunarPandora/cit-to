'use client';

import { useState } from 'react';

import { cn } from '@/lib/cn';

export function initialsFor(name: string, email?: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const local = (email ?? '').split('@')[0].trim();
  return local ? local.slice(0, 2).toUpperCase() : '?';
}

export function UserAvatar({
  name,
  email,
  picture,
  className,
}: {
  name: string;
  email?: string;
  picture?: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = picture && !failed ? picture : null;
  const tokens = (className ?? '').split(/\s+/).filter(Boolean);
  const hasSize = tokens.some((token) => token.startsWith('size-'));
  const hasTextSize = tokens.some((token) => token.startsWith('text-['));

  if (src) {
    return (
      <img
        src={src}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={cn(
          'shrink-0 rounded-full bg-canvas object-cover',
          !hasSize && 'size-8',
          className,
        )}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-ink font-medium text-white',
        !hasSize && 'size-8',
        !hasTextSize && 'text-[11px]',
        className,
      )}
    >
      {initialsFor(name, email)}
    </span>
  );
}
