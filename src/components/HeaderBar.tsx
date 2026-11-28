import { BookOpen, Cpu, History, User as UserIcon } from 'lucide-react';
import type { User } from '../types/getregister.ts';

interface HeaderBarProps {
  user: User | null;
  historyCount: number;
  onOpenAuth: () => void;
  onOpenHistory: () => void;
  onOpenSwagger: () => void;
}

export function HeaderBar({
  user,
  historyCount,
  onOpenAuth,
  onOpenHistory,
  onOpenSwagger,
}: HeaderBarProps) {
  const initials = user
    ? user.name
        .split(' ')
        .map((part) => part[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '';

  return (
    <header className="h-16 w-full bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
      {/* Brand Zone */}
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-gradient-to-br from-sky-100 via-indigo-100 to-violet-100 border border-indigo-200/70 text-indigo-600 shadow-2xs"
          aria-hidden="true"
        >
          <Cpu className="w-5 h-5 stroke-[1.9]" />
        </div>
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h1 className="text-[18px] sm:text-[19px] font-semibold text-slate-900 tracking-tight whitespace-nowrap truncate">
            GetRegister
          </h1>
          <span className="hidden md:inline-block text-[13px] text-slate-500 whitespace-nowrap truncate">
            Universal Datasheet &amp; Register Parser
          </span>
        </div>
      </div>

      {/* Action Zone */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenHistory}
          className="h-9 px-3 rounded-xl text-[13px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          title="Saved parsing history"
        >
          <History className="w-4 h-4 text-slate-500" />
          <span className="hidden sm:inline">History</span>
          {user && historyCount > 0 && (
            <span className="text-[12px] font-mono text-indigo-600 tabular-nums">
              {historyCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSwagger}
          className="h-9 px-3.5 bg-slate-50/90 hover:bg-indigo-50/70 border border-slate-200/80 hover:border-indigo-200 rounded-xl flex items-center gap-2 text-[13px] font-medium text-slate-700 hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Open Swagger REST API Documentation"
        >
          <BookOpen className="w-4 h-4 text-indigo-500" />
          <span className="hidden sm:inline">API Docs</span>
        </button>

        <button
          type="button"
          onClick={onOpenAuth}
          aria-label={user ? `Account: ${user.name}` : 'Sign in or create account'}
          title={user ? `${user.name} (${user.email})` : 'Sign in to save history'}
          className="h-9 px-2.5 rounded-xl bg-gradient-to-br from-sky-50 to-indigo-50 border border-indigo-200/70 hover:border-indigo-300 text-indigo-600 flex items-center gap-2 transition-colors shrink-0 cursor-pointer"
        >
          {user ? (
            <>
              <span className="text-[12px] font-semibold tracking-wide">{initials}</span>
              <span className="hidden lg:inline text-[12.5px] font-medium text-slate-700 max-w-[110px] truncate">
                {user.name.split(' ')[0]}
              </span>
            </>
          ) : (
            <UserIcon className="w-4 h-4" />
          )}
        </button>
      </div>
    </header>
  );
}
