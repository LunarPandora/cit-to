'use client';

import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { cn } from '@/lib/cn';
import { ghostButtonClass } from '@/lib/styles';

export function SignOutButton({
  className,
  label = 'Sign out',
  compact = false,
}: {
  className?: string;
  label?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login');
      router.refresh();
    }
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={busy}
      className={cn(ghostButtonClass, className)}
      aria-label={label}
    >
      <LogOut className="size-4" />
      {compact ? null : <span>{busy ? 'Signing out…' : label}</span>}
    </button>
  );
}
