import Link from 'next/link';

import { SignOutButton } from '@/components/auth/sign-out-button';
import { getSessionUser } from '@/lib/session';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();

  return (
    <div className="min-h-screen bg-[var(--surface-muted)]">
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <Link href="/dashboard" className="font-semibold">
            KANTAN
          </Link>

          {user && (
            <div className="flex items-center gap-4">
              {user.role === 'ADMIN' && (
                <Link href="/admin" className="text-sm text-[var(--text-muted)] hover:underline">
                  管理
                </Link>
              )}
              <span className="hidden text-sm text-[var(--text-muted)] sm:inline">
                {user.email}
              </span>
              <SignOutButton />
            </div>
          )}
        </div>
      </header>

      <div className="bg-[var(--surface)]">{children}</div>
    </div>
  );
}
