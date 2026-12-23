'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Plus, UserCheck } from 'lucide-react';
import { toast } from 'sonner';

import { Modal } from '@/components/ui/modal';
import { roleLabel, type AccessRole, type AccessUser } from '@/lib/access-shared';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/date';
import {
  cardClass,
  controlClass,
  hintClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/lib/styles';

const ROLE_STYLE: Record<AccessRole, string> = {
  admin: 'bg-brand-50 text-brand-800 ring-brand-200/70',
  standard: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
  pending: 'bg-amber-50 text-amber-800 ring-amber-200/80',
};

const ROLE_DOT: Record<AccessRole, string> = {
  admin: 'bg-brand-600',
  standard: 'bg-emerald-500',
  pending: 'bg-amber-500',
};

export function AdminUsersPanel({
  users,
  currentEmail,
}: {
  users: AccessUser[];
  currentEmail: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'standard' | 'admin'>('standard');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rowBusy, setRowBusy] = useState<string | null>(null);

  function openAdd() {
    setEmail('');
    setName('');
    setRole('standard');
    setError(null);
    setOpen(true);
  }

  async function addUser(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, role }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? 'Could not add that user.');
        return;
      }
      toast.success(`${email} added as ${roleLabel(role)}`);
      setOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(targetEmail: string, nextRole: AccessRole) {
    setRowBusy(targetEmail);
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(targetEmail)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        toast.error(data.error ?? 'Could not change that role.');
        return;
      }
      toast.success(`${targetEmail} is now ${roleLabel(nextRole)}`);
      router.refresh();
    } finally {
      setRowBusy(null);
    }
  }

  return (
    <section className={cn(cardClass, 'overflow-hidden')}>
      <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div>
          <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-ink">Users</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            New Calvin accounts start as pending. Approve them here, or add a user before they sign
            in.
          </p>
        </div>
        <button type="button" onClick={openAdd} className={cn(primaryButtonClass, 'shrink-0')}>
          <Plus className="size-4" />
          Add user
        </button>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[640px] text-left">
          <thead className="border-b border-line bg-canvas/60 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft/80">
            <tr>
              <th className="px-4 py-2.5 sm:px-5">User</th>
              <th className="px-4 py-2.5">Access</th>
              <th className="px-4 py-2.5">Since</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const isSelf = user.email === currentEmail;
              const rowBusyNow = rowBusy === user.email;
              return (
                <tr
                  key={user.email}
                  className="border-b border-line/70 last:border-0 hover:bg-brand-50/25"
                >
                  <td className="max-w-[16rem] px-4 py-3 sm:px-5">
                    <p className="truncate text-[13.5px] font-medium text-ink">
                      {user.name || user.email}
                      {isSelf ? <span className="ml-1.5 text-[11.5px] text-ink-soft">(you)</span> : null}
                    </p>
                    <p className="truncate text-[12px] text-ink-soft">{user.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-2 py-[3px] text-[11px] font-medium ring-1 ring-inset',
                          ROLE_STYLE[user.role],
                        )}
                      >
                        <span className={cn('size-1 rounded-full', ROLE_DOT[user.role])} />
                        {roleLabel(user.role)}
                      </span>
                      <label className="sr-only" htmlFor={`role-${user.email}`}>
                        Role for {user.email}
                      </label>
                      <select
                        id={`role-${user.email}`}
                        value={user.role}
                        disabled={isSelf || rowBusyNow}
                        onChange={(event) => changeRole(user.email, event.target.value as AccessRole)}
                        className="h-8 rounded-lg border border-line bg-surface px-2 text-[12.5px] text-ink outline-none transition hover:border-ink-soft/25 focus:border-brand-300 focus:ring-[3px] focus:ring-brand-100/80 disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-soft"
                      >
                        <option value="pending">Pending approval</option>
                        <option value="standard">Standard user</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                  </td>
                  <td className="tnum whitespace-nowrap px-4 py-3 text-[12px] text-ink-soft">
                    {formatDate(user.created_at)}
                    {user.last_login_at ? (
                      <span className="block text-[11px] text-ink-soft/70">
                        last in {formatDate(user.last_login_at)}
                      </span>
                    ) : (
                      <span className="block text-[11px] text-ink-soft/70">never signed in</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {user.role === 'pending' ? (
                      <button
                        type="button"
                        onClick={() => changeRole(user.email, 'standard')}
                        disabled={rowBusyNow}
                        className={cn(secondaryButtonClass, 'min-h-8 px-3 py-1 text-[12.5px]')}
                      >
                        <UserCheck className="size-3.5" />
                        {rowBusyNow ? 'Approving…' : 'Approve'}
                      </button>
                    ) : (
                      <span className="text-[12px] text-ink-soft/60">
                        {user.approved_at ? `Approved ${formatDate(user.approved_at)}` : '—'}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-line/70 md:hidden">
        {users.map((user) => {
          const isSelf = user.email === currentEmail;
          const rowBusyNow = rowBusy === user.email;
          return (
            <div key={user.email} className="p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-medium text-ink">
                    {user.name || user.email}
                    {isSelf ? <span className="ml-1.5 text-[11.5px] text-ink-soft">(you)</span> : null}
                  </p>
                  <p className="truncate text-[12px] text-ink-soft">{user.email}</p>
                </div>
                <span
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-[3px] text-[11px] font-medium ring-1 ring-inset',
                    ROLE_STYLE[user.role],
                  )}
                >
                  <span className={cn('size-1 rounded-full', ROLE_DOT[user.role])} />
                  {roleLabel(user.role)}
                </span>
              </div>
              <div className="tnum mt-2 text-[12px] text-ink-soft/80">
                <p>Since {formatDate(user.created_at)}</p>
                <p className="text-[11px] text-ink-soft/70">
                  {user.last_login_at
                    ? `last in ${formatDate(user.last_login_at)}`
                    : 'never signed in'}
                </p>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <select
                  aria-label={`Role for ${user.email}`}
                  value={user.role}
                  disabled={isSelf || rowBusyNow}
                  onChange={(event) => changeRole(user.email, event.target.value as AccessRole)}
                  className="h-9 rounded-lg border border-line bg-surface px-2 text-[12.5px] text-ink outline-none transition hover:border-ink-soft/25 focus:border-brand-300 focus:ring-[3px] focus:ring-brand-100/80 disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-soft"
                >
                  <option value="pending">Pending approval</option>
                  <option value="standard">Standard user</option>
                  <option value="admin">Admin</option>
                </select>
                {user.role === 'pending' ? (
                  <button
                    type="button"
                    onClick={() => changeRole(user.email, 'standard')}
                    disabled={rowBusyNow}
                    className={cn(secondaryButtonClass, 'min-h-9 px-3 py-1 text-[12.5px]')}
                  >
                    <UserCheck className="size-3.5" />
                    {rowBusyNow ? 'Approving…' : 'Approve'}
                  </button>
                ) : (
                  <span className="text-[12px] text-ink-soft/60">
                    {user.approved_at ? `Approved ${formatDate(user.approved_at)}` : '—'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Add user"
        description="Approved users can add links, edit them and delete the links they added."
        footer={
          <>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={secondaryButtonClass}
              disabled={busy}
            >
              Cancel
            </button>
            <button type="submit" form="add-user-form" className={primaryButtonClass} disabled={busy}>
              {busy ? 'Adding…' : 'Add user'}
            </button>
          </>
        }
      >
        <form id="add-user-form" onSubmit={addUser} className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="admin-user-email">
              Email
            </label>
            <input
              id="admin-user-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@calvin.ac.id"
              className={controlClass}
              autoComplete="off"
              required
            />
            <p className={hintClass}>Use a Calvin Workspace email address.</p>
          </div>
          <div>
            <label className={labelClass} htmlFor="admin-user-name">
              Name <span className="ml-1 normal-case tracking-normal text-ink-soft/50">optional</span>
            </label>
            <input
              id="admin-user-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Full name"
              className={controlClass}
              autoComplete="off"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="admin-user-role">
              Access
            </label>
            <select
              id="admin-user-role"
              value={role}
              onChange={(event) => setRole(event.target.value as 'standard' | 'admin')}
              className={controlClass}
            >
              <option value="standard">Standard user</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          {error ? (
            <p
              role="alert"
              className="rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] leading-relaxed text-rose-800"
            >
              {error}
            </p>
          ) : null}
        </form>
      </Modal>
    </section>
  );
}
