import { Check, Copy, Download, FileCode2, Radio } from 'lucide-react';
import { type ReactNode, useState } from 'react';

interface CodeEditorPanelProps {
  code: string;
  registerName: string;
  detectedDevice?: string;
  targetLanguage: string;
  isStreaming: boolean;
}

const KEYWORD_SET = new Set([
  'typedef',
  'struct',
  'union',
  'enum',
  'volatile',
  'const',
  'static',
  'inline',
  'constexpr',
  'namespace',
  'extern',
  'pub',
  'mod',
  'use',
  'impl',
  'fn',
  'let',
  'mut',
]);

const TYPE_SET = new Set([
  'uint32_t',
  'uint16_t',
  'uint8_t',
  'int32_t',
  'int16_t',
  'int8_t',
  'size_t',
  'bool',
  'void',
  'u32',
  'u16',
  'u8',
  'usize',
]);

function renderHighlightedLine(line: string): ReactNode {
  if (!line) {
    return '\u00A0';
  }

  const commentIndex = line.indexOf('//');
  const codePart = commentIndex >= 0 ? line.slice(0, commentIndex) : line;
  const commentPart = commentIndex >= 0 ? line.slice(commentIndex) : '';

  const tokens: ReactNode[] = [];
  const regex = /(#define|#ifndef|#ifdef|#endif|#pragma|#include|0x[0-9A-Fa-f]+(?:UL|U|L)?|\b\d+(?:UL|U|L)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b|<<|>>|[{}();,*=<>|&~+-\[\]])/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let prevToken = '';
  let keyCounter = 0;

  while ((match = regex.exec(codePart)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(codePart.slice(lastIndex, match.index));
    }
    const token = match[0];
    let className = 'text-slate-800';

    if (token.startsWith('#')) {
      className = 'text-fuchsia-600 font-medium';
    } else if (/^0x[0-9A-Fa-f]+/i.test(token) || /^\d+(?:UL|U|L)?$/i.test(token)) {
      className = 'text-teal-600';
    } else if (KEYWORD_SET.has(token)) {
      className = 'text-blue-600';
    } else if (TYPE_SET.has(token)) {
      className = 'text-cyan-700';
    } else if (prevToken === '#define' || prevToken === '#ifndef' || /^[A-Z][A-Z0-9_]{2,}$/.test(token)) {
      className = 'text-violet-700';
    } else if (token.endsWith('_TypeDef') || token.endsWith('Regs')) {
      className = 'text-blue-700 font-medium';
    }

    tokens.push(
      <span key={`t-${keyCounter++}`} className={className}>
        {token}
      </span>
    );

    prevToken = token;
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < codePart.length) {
    tokens.push(codePart.slice(lastIndex));
  }

  if (commentPart) {
    tokens.push(
      <span key={`c-${keyCounter++}`} className="text-amber-700">
        {commentPart}
      </span>
    );
  }

  return tokens;
}

export function CodeEditorPanel({
  code,
  registerName,
  detectedDevice,
  targetLanguage,
  isStreaming,
}: CodeEditorPanelProps) {
  const [copied, setCopied] = useState(false);

  const lines = code.split('\n');
  const displayLines = lines.length > 0 ? lines : [''];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const el = document.createElement('textarea');
      el.value = code;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const getFileExtension = () => {
    if (targetLanguage.toLowerCase().includes('rust')) return '.rs';
    if (targetLanguage.toLowerCase().includes('c++')) return '.hpp';
    return '.h';
  };

  const handleExport = () => {
    const ext = getFileExtension();
    const safeName =
      (registerName || 'registers').replace(/[^A-Za-z0-9_]/g, '_').toLowerCase() + ext;
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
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
    <section
      aria-label="Generated Code Editor"
      className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] flex flex-col h-full min-h-[380px] lg:min-h-0 min-w-0 overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-3.5 bg-white border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-violet-50 border border-violet-200/70 text-violet-600 flex items-center justify-center shrink-0">
            <FileCode2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-[16.5px] font-semibold text-slate-900 tracking-tight whitespace-nowrap">
                Code
              </h2>
              {isStreaming && (
                <span className="inline-flex items-center gap-1 text-[12px] font-medium text-sky-600 whitespace-nowrap">
                  <Radio className="w-3 h-3 animate-pulse" />
                  <span>Streaming</span>
                </span>
              )}
            </div>
            {detectedDevice && (
              <p className="text-[11.5px] text-slate-500 truncate">{detectedDevice}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!code}
            className="h-9 px-3.5 rounded-xl bg-[#5B9DF6] hover:bg-[#468CEB] active:bg-[#3B82F6] disabled:opacity-50 text-white text-[13px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Code</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExport}
            disabled={!code}
            className="h-9 px-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200/70 disabled:opacity-50 text-slate-700 border border-slate-200/90 text-[13px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export ({getFileExtension()})</span>
          </button>
        </div>
      </div>

      {/* Code Viewport */}
      <div className="flex-1 overflow-auto bg-[#F8FAFC] py-4 px-2 gr-scroll font-mono text-[13px] leading-[1.7] tabular-nums">
        <div className="min-w-max">
          {displayLines.map((line, index) => (
            <div
              key={index}
              className="flex items-start px-2 hover:bg-indigo-50/40 transition-colors"
            >
              <span className="w-9 pr-4 text-right text-slate-400 select-none shrink-0 text-[12.5px]">
                {index + 1}
              </span>
              <pre className="whitespace-pre font-mono text-slate-800 m-0">
                {renderHighlightedLine(line)}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
