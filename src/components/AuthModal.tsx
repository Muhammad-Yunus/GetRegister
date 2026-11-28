import { Loader2, LogOut, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import type { User } from '../types/getregister.ts';

interface AuthModalProps {
  isOpen: boolean;
  user: User | null;
  onClose: () => void;
  onAuthSuccess: (user: User, token: string) => void;
  onLogout: () => void;
}

export function AuthModal({
  isOpen,
  user,
  onClose,
  onAuthSuccess,
  onLogout,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login' ? { email, password } : { name, email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Authentication failed.');
        setLoading(false);
        return;
      }

      onAuthSuccess(data.user, data.token);
      setPassword('');
      onClose();
    } catch {
      setError('Network error while contacting server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs p-4 flex items-center justify-center">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200/70 text-indigo-600 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h3 className="text-[16.5px] font-semibold text-slate-900">
              {user
                ? 'Engineer Account'
                : mode === 'login'
                ? 'Sign In to GetRegister'
                : 'Create Account'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {user ? (
          <div className="p-5 space-y-4">
            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 to-indigo-50 border border-indigo-200/60">
              <div className="w-11 h-11 rounded-xl bg-white border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 shadow-2xs">
                <UserIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-semibold text-slate-900 truncate">
                  {user.name}
                </div>
                <div className="text-[13px] text-slate-600 truncate">{user.email}</div>
              </div>
            </div>

            <p className="text-[13px] text-slate-600 leading-relaxed">
              Your uploaded datasheets, parsing logs, and generated headers are automatically saved
              to your private workspace history.
            </p>

            <button
              type="button"
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="w-full h-10 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[14px] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div className="flex p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-1.5 text-[13px] font-medium rounded-lg transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 py-1.5 text-[13px] font-medium rounded-lg transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-[13px] font-medium text-slate-600 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ari Wibowo"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-[14px] focus:outline-none focus:border-indigo-400"
                />
              </div>
            )}

            <div>
              <label className="block text-[13px] font-medium text-slate-600 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="engineer@company.com"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-[14px] focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-slate-600 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-[14px] focus:outline-none focus:border-indigo-400"
              />
            </div>

            {error && (
              <div className="text-[12.5px] text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-xl bg-gradient-to-r from-[#5B9DF6] to-[#6366F1] hover:from-[#4A8EF0] hover:to-[#4F46E5] disabled:opacity-60 text-white text-[14px] font-medium flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
