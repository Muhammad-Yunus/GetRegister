import { BookOpen, X } from 'lucide-react';

interface SwaggerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SwaggerModal({ isOpen, onClose }: SwaggerModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs p-4 sm:p-6 flex items-center justify-center">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-5xl h-[86vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200/70 text-indigo-600 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <h3 className="text-[16.5px] font-semibold text-slate-900 truncate">
              GetRegister REST API — Swagger OpenAPI 3.0
            </h3>
            <span className="hidden sm:inline-block text-[12px] font-mono text-slate-500">
              /api/docs
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <iframe
          title="GetRegister Swagger API Documentation"
          src="/api/docs"
          className="w-full flex-1 border-0 bg-white"
        />
      </div>
    </div>
  );
}
