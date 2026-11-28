import { Cpu, Download, History, Search, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { ParsingHistoryItem, User } from '../types/getregister.ts';

interface HistoryDrawerProps {
  isOpen: boolean;
  user: User | null;
  items: ParsingHistoryItem[];
  loading: boolean;
  onClose: () => void;
  onSelect: (item: ParsingHistoryItem) => void;
  onDelete: (id: number) => void;
  onOpenAuth: () => void;
}

export function HistoryDrawer({
  isOpen,
  user,
  items,
  loading,
  onClose,
  onSelect,
  onDelete,
  onOpenAuth,
}: HistoryDrawerProps) {
  const [query, setQuery] = useState('');

  if (!isOpen) return null;

  const filtered = items.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.fileName.toLowerCase().includes(q) ||
      item.detectedDevice.toLowerCase().includes(q) ||
      item.registerName.toLowerCase().includes(q)
    );
  });

  const handleDownloadHeader = (item: ParsingHistoryItem) => {
    const safeName =
      (item.registerName || 'registers').replace(/[^A-Za-z0-9_]/g, '_').toLowerCase() + '.h';
    const blob = new Blob([item.generatedCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200/70 text-indigo-600 flex items-center justify-center shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[16.5px] font-semibold text-slate-900">Parsing History</h3>
              <p className="text-[12px] text-slate-500">
                Saved datasheets, bitmask logs, and headers
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!user ? (
          <div className="p-6 flex-1 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-500 flex items-center justify-center mb-3">
              <Cpu className="w-6 h-6" />
            </div>
            <p className="text-[14px] text-slate-600 mb-4 max-w-xs leading-relaxed">
              Sign in to automatically save your parsed datasheets and generated register headers
              across sessions.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#5B9DF6] to-[#6366F1] hover:from-[#4A8EF0] hover:to-[#4F46E5] text-white text-[14px] font-medium transition-all cursor-pointer shadow-xs"
            >
              Sign In or Register
            </button>
          </div>
        ) : (
          <>
            <div className="p-4 border-b border-slate-100 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter by component, register, or file..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 text-[13px] focus:outline-none focus:border-indigo-400"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 gr-scroll">
              {loading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-20 rounded-2xl bg-slate-100 animate-pulse border border-slate-200/70"
                    />
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="py-12 text-center text-[13.5px] text-slate-500">
                  {items.length === 0
                    ? 'No saved parsing history yet. Run Generate Code to save your first register header.'
                    : 'No matching history entries found.'}
                </div>
              ) : (
                filtered.map((item) => (
                  <div
                    key={item.id ?? item.createdAt}
                    className="rounded-2xl border border-slate-200/80 hover:border-indigo-300 bg-slate-50/70 hover:bg-indigo-50/40 p-3.5 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(item);
                          onClose();
                        }}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-[14px] font-semibold text-slate-900 truncate">
                          {item.registerName}
                        </div>
                        <div className="text-[12px] text-slate-600 truncate mt-0.5">
                          {item.detectedDevice} · {item.baseAddress} · {item.fileName}
                        </div>
                        <div className="text-[11.5px] text-slate-400 mt-1 font-mono tabular-nums">
                          {new Date(item.createdAt).toLocaleString()}
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDownloadHeader(item)}
                          title="Download header"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-white cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        {item.id !== null && (
                          <button
                            type="button"
                            onClick={() => onDelete(item.id!)}
                            title="Delete entry"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-white cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
