import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Code2,
  Cpu,
  Info,
  Loader2,
  Play,
  Radio,
  SlidersHorizontal,
  Terminal,
  XCircle,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  type ParsingLogEntry,
  TARGET_LANGUAGES,
} from '../types/getregister.ts';

interface ParsingPanelProps {
  targetLanguage: string;
  onChangeTargetLanguage: (val: string) => void;
  onGenerate: () => void;
  isParsing: boolean;
  logs: ParsingLogEntry[];
  errorMessage: string | null;
}

export function ParsingPanel({
  targetLanguage,
  onChangeTargetLanguage,
  onGenerate,
  isParsing,
  logs,
  errorMessage,
}: ParsingPanelProps) {
  const logContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = logContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [logs]);

  const renderLogBadge = (level: ParsingLogEntry['level']) => {
    switch (level) {
      case 'OK':
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 mr-1.5 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>[OK]</span>
          </span>
        );
      case 'INFO':
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 mr-1.5 shrink-0">
            <Info className="w-3.5 h-3.5 text-indigo-500" />
            <span>[INFO]</span>
          </span>
        );
      case 'WARN':
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-amber-700 mr-1.5 shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>[WARN]</span>
          </span>
        );
      case 'ERR':
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-rose-700 mr-1.5 shrink-0">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            <span>[ERR]</span>
          </span>
        );
    }
  };

  return (
    <section
      aria-label="Parsing Settings and Stream Log"
      className="flex flex-col gap-4 h-full min-h-[460px] lg:min-h-0 min-w-0"
    >
      {/* Top Card: Soft Pastel Lavender-Sky Settings */}
      <div className="bg-gradient-to-br from-[#F0F5FF] via-[#F4F3FF] to-[#EDF5FF] border border-indigo-200/60 rounded-2xl p-5 shadow-[0_2px_12px_-4px_rgba(99,102,241,0.08)] shrink-0">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-8 h-8 rounded-lg bg-white border border-indigo-100 text-indigo-600 flex items-center justify-center shadow-2xs shrink-0">
            <SlidersHorizontal className="w-4 h-4" />
          </div>
          <h2 className="text-[16.5px] font-semibold text-slate-900 tracking-tight">
            Parsing Settings
          </h2>
        </div>

        <div className="space-y-3.5">
          <div>
            <label
              htmlFor="target-lang-select"
              className="block text-[13px] font-medium text-slate-600 mb-1.5"
            >
              Target Language
            </label>
            <div className="relative">
              <Code2 className="w-4 h-4 text-indigo-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="target-lang-select"
                value={targetLanguage}
                onChange={(e) => onChangeTargetLanguage(e.target.value)}
                disabled={isParsing}
                className="w-full h-10 pl-9 pr-9 bg-white border border-slate-200/90 rounded-xl text-[13.5px] font-medium text-slate-800 appearance-none shadow-2xs focus:outline-none focus:border-indigo-400 disabled:opacity-60 cursor-pointer"
              >
                {TARGET_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-start gap-2 text-[12px] text-slate-600 leading-relaxed pt-0.5">
            <Cpu className="w-3.5 h-3.5 text-indigo-500 mt-0.5 shrink-0" />
            <span>
              Auto-extracts component part, bus interface, addresses, and bitmasks directly from
              your datasheet.
            </span>
          </div>

          <button
            type="button"
            onClick={onGenerate}
            disabled={isParsing}
            className="w-full h-11 rounded-xl bg-gradient-to-r from-[#5B9DF6] to-[#6366F1] hover:from-[#4A8EF0] hover:to-[#4F46E5] active:scale-[0.99] disabled:opacity-70 text-white font-semibold text-[14.5px] shadow-[0_6px_16px_-4px_rgba(91,157,246,0.45)] transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {isParsing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Parsing Datasheet...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Generate Code</span>
              </>
            )}
          </button>

          {errorMessage && (
            <p className="text-[12px] text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 leading-snug">
              {errorMessage}
            </p>
          )}
        </div>
      </div>

      {/* Bottom Card: Soft Pastel Mint Parsing Log */}
      <div className="bg-gradient-to-b from-[#ECFCF2] to-[#F3FDF7] border border-emerald-200/70 rounded-2xl p-5 flex-1 min-h-[240px] lg:min-h-0 flex flex-col shadow-[0_2px_12px_-4px_rgba(16,185,129,0.08)]">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-emerald-200/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white border border-emerald-200/70 text-emerald-600 flex items-center justify-center shadow-2xs shrink-0">
              <Terminal className="w-4 h-4" />
            </div>
            <h2 className="text-[16.5px] font-semibold text-slate-900 tracking-tight">
              Parsing Log
            </h2>
          </div>

          {isParsing && (
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-emerald-700 whitespace-nowrap">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>Live</span>
            </span>
          )}
        </div>

        <div
          ref={logContainerRef}
          className="flex-1 overflow-y-auto pt-3 pr-1.5 gr-scroll-mint font-mono text-[12.2px] leading-[1.65] space-y-2"
        >
          {logs.length === 0 ? (
            <p className="text-slate-600">
              Ready to parse. Upload any IC or MCU datasheet PDF/image and click Generate Code.
            </p>
          ) : (
            logs.map((entry, idx) => (
              <div key={idx} className="break-words text-slate-800 flex items-start">
                <div className="leading-[1.6]">
                  {renderLogBadge(entry.level)}
                  <span>{entry.message}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
