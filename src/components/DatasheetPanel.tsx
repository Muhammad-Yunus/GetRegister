import {
  ChevronLeft,
  ChevronRight,
  FileText,
  FileUp,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  PanelLeft,
  RotateCcw,
  Scan,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  type ChangeEvent,
  type DragEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { LoadedDatasheet } from '../types/getregister.ts';
import { SampleDatasheetSheet } from './SampleDatasheetSheet.tsx';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface DatasheetPanelProps {
  datasheet: LoadedDatasheet;
  onSelectFile: (file: File) => void;
  onResetToSample: () => void;
}

interface PdfPageCanvasProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNum: number;
  containerWidth: number;
  zoom: number;
  onVisible: (pageNum: number) => void;
  registerRef: (pageNum: number, el: HTMLDivElement | null) => void;
}

function PdfPageCanvas({
  pdfDoc,
  pageNum,
  containerWidth,
  zoom,
  onVisible,
  registerRef,
}: PdfPageCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(pageNum <= 3);
  const [aspectRatio, setAspectRatio] = useState(1.414);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true);
            if (entry.intersectionRatio >= 0.35) {
              onVisible(pageNum);
            }
          }
        }
      },
      {
        rootMargin: '400px 0px',
        threshold: [0.05, 0.35, 0.65],
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNum, onVisible]);

  useEffect(() => {
    if (!isVisible) return;

    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function render() {
      const canvas = canvasRef.current;
      if (!canvas) return;

      try {
        const page = await pdfDoc.getPage(pageNum);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        setAspectRatio(baseViewport.height / baseViewport.width);

        const targetWidth = Math.max(240, (containerWidth - 28) * zoom);
        const scale = targetWidth / baseViewport.width;
        const viewport = page.getViewport({ scale });

        const context = canvas.getContext('2d');
        if (!context) return;

        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({
          canvasContext: context,
          canvas,
          viewport,
        });
        await renderTask.promise;
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== 'RenderingCancelledException') {
          console.error(`PDF page ${pageNum} render error:`, err);
        }
      }
    }

    render();

    return () => {
      cancelled = true;
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [pdfDoc, pageNum, containerWidth, zoom, isVisible]);

  const placeholderWidth = Math.max(240, Math.floor((containerWidth - 28) * zoom));
  const placeholderHeight = Math.floor(placeholderWidth * aspectRatio);

  return (
    <div
      ref={(el) => {
        wrapperRef.current = el;
        registerRef(pageNum, el);
      }}
      className="flex flex-col items-center"
    >
      <div
        className="bg-white border border-slate-200/90 shadow-sm rounded-sm overflow-hidden flex items-center justify-center"
        style={{
          minWidth: `${placeholderWidth}px`,
          minHeight: isVisible ? undefined : `${placeholderHeight}px`,
        }}
      >
        <canvas ref={canvasRef} className="block" />
      </div>
      <span className="text-[11px] font-mono text-slate-400 mt-1 mb-3 tabular-nums select-none">
        Page {pageNum}
      </span>
    </div>
  );
}

export function DatasheetPanel({
  datasheet,
  onSelectFile,
  onResetToSample,
}: DatasheetPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(460);
  const [isDragging, setIsDragging] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pageNumber, setPageNumber] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const isPdf =
    !datasheet.isSample &&
    (datasheet.mimeType === 'application/pdf' ||
      datasheet.fileName.toLowerCase().endsWith('.pdf'));
  const isImage = !datasheet.isSample && datasheet.mimeType.startsWith('image/');

  // Measure scroll viewport width so PDF pages fit cleanly across full width
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setContainerWidth(el.clientWidth);
      }
    };
    updateWidth();

    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isFullscreen, showThumbnails]);

  // Load PDF document via pdfjs-dist
  useEffect(() => {
    let cancelled = false;
    let activeTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    async function loadPdf() {
      if (!isPdf || !datasheet.fileBase64) {
        setPdfDoc(null);
        setTotalPages(1);
        setPageNumber(1);
        setPageInput('1');
        setPdfError(null);
        return;
      }

      try {
        setPdfError(null);
        const rawBase64 = datasheet.fileBase64.includes(',')
          ? datasheet.fileBase64.split(',')[1]
          : datasheet.fileBase64;
        const binaryString = atob(rawBase64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }

        activeTask = pdfjsLib.getDocument({ data: bytes });
        const loadedDoc = await activeTask.promise;
        if (cancelled) {
          await activeTask.destroy();
          return;
        }
        setPdfDoc(loadedDoc);
        setTotalPages(loadedDoc.numPages);
        setPageNumber(1);
        setPageInput('1');
      } catch (err) {
        console.error('PDF load error:', err);
        if (!cancelled) {
          setPdfError('Unable to render PDF preview, but AI parsing still works.');
        }
      }
    }

    loadPdf();

    return () => {
      cancelled = true;
      if (activeTask) {
        void activeTask.destroy();
      }
    };
  }, [datasheet, isPdf]);

  const registerPageRef = useCallback((pageNum: number, el: HTMLDivElement | null) => {
    if (el) {
      pageRefs.current.set(pageNum, el);
    } else {
      pageRefs.current.delete(pageNum);
    }
  }, []);

  const handleVisiblePage = useCallback((visiblePage: number) => {
    setPageNumber(visiblePage);
    setPageInput(String(visiblePage));
  }, []);

  const scrollToPage = useCallback(
    (targetPage: number) => {
      const clamped = Math.min(totalPages, Math.max(1, targetPage));
      setPageNumber(clamped);
      setPageInput(String(clamped));
      const targetEl = pageRefs.current.get(clamped);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [totalPages]
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectFile(file);
    }
    e.target.value = '';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onSelectFile(file);
    }
  };

  const clampZoom = useCallback((next: number) => {
    setZoom(Math.min(2.2, Math.max(0.6, Number(next.toFixed(2)))));
  }, []);

  const commitPageInput = () => {
    const num = Number.parseInt(pageInput, 10);
    if (Number.isFinite(num) && num >= 1 && num <= totalPages) {
      scrollToPage(num);
    } else {
      setPageInput(String(pageNumber));
    }
  };

  const previewToolbar = (
    <div className="h-11 px-3 border-b border-slate-200/70 bg-slate-50/70 flex items-center justify-between gap-2 shrink-0 text-slate-600">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setShowThumbnails((prev) => !prev)}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
            showThumbnails ? 'bg-sky-100 text-sky-700' : 'hover:bg-slate-200/60'
          }`}
          title="Toggle page list"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => clampZoom(zoom - 0.15)}
          className="p-1.5 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer"
          title="Zoom out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        <span className="text-[12px] font-mono text-slate-500 w-10 text-center tabular-nums select-none">
          {Math.round(zoom * 100)}%
        </span>

        <button
          type="button"
          onClick={() => clampZoom(zoom + 0.15)}
          className="p-1.5 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer"
          title="Zoom in"
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        <span className="h-4 w-px bg-slate-200 mx-1" aria-hidden="true" />

        <div className="flex items-center gap-1.5 text-[12.5px]">
          <input
            type="text"
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            onBlur={commitPageInput}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitPageInput();
            }}
            aria-label="Current page"
            className="w-10 h-7 border border-slate-200 rounded-lg text-center text-[12.5px] font-medium text-slate-800 bg-white focus:outline-none focus:border-sky-400 tabular-nums"
          />
          <span className="text-slate-500 whitespace-nowrap tabular-nums">/ {totalPages}</span>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-0.5 ml-0.5">
            <button
              type="button"
              onClick={() => scrollToPage(pageNumber - 1)}
              disabled={pageNumber <= 1}
              className="p-1 rounded-lg hover:bg-slate-200/60 disabled:opacity-35 cursor-pointer"
              title="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => scrollToPage(pageNumber + 1)}
              disabled={pageNumber >= totalPages}
              className="p-1 rounded-lg hover:bg-slate-200/60 disabled:opacity-35 cursor-pointer"
              title="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1">
        {!datasheet.isSample && (
          <button
            type="button"
            onClick={onResetToSample}
            className="p-1.5 rounded-lg hover:bg-slate-200/60 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            title="Reset to sample datasheet"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => clampZoom(1)}
          className="p-1.5 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer"
          title="Fit to width (100%)"
        >
          <Scan className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setIsFullscreen((prev) => !prev)}
          className="p-1.5 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer"
          title={isFullscreen ? 'Exit expanded view' : 'Expand preview'}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  const previewBody = (
    <div className="flex flex-1 min-h-0 min-w-0 overflow-hidden bg-[#F7F9FD]">
      {showThumbnails && (
        <aside className="w-24 border-r border-slate-200/70 bg-slate-50/80 p-2 overflow-y-auto space-y-1.5 shrink-0 gr-scroll">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => scrollToPage(p)}
              className={`w-full py-1.5 px-2 rounded-lg border text-[11.5px] font-mono transition-colors cursor-pointer tabular-nums ${
                p === pageNumber
                  ? 'bg-white border-sky-400 text-sky-700 font-semibold shadow-2xs'
                  : 'bg-white/70 border-slate-200/80 text-slate-500 hover:bg-white'
              }`}
            >
              P.{p}
            </button>
          ))}
        </aside>
      )}

      <div ref={scrollContainerRef} className="flex-1 min-w-0 overflow-auto p-3.5 gr-scroll">
        {datasheet.isSample && <SampleDatasheetSheet zoom={zoom} />}

        {isImage && datasheet.objectUrl && (
          <div className="flex justify-center">
            <img
              src={datasheet.objectUrl}
              alt={datasheet.fileName}
              referrerPolicy="no-referrer"
              className="border border-slate-200 bg-white shadow-sm rounded-lg max-w-full object-contain origin-top transition-transform duration-150"
              style={{ transform: `scale(${zoom})` }}
            />
          </div>
        )}

        {isPdf && (
          <div className="flex flex-col items-center">
            {pdfError ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-center max-w-sm mt-8 shadow-2xs">
                <p className="text-[13px] text-slate-600">{pdfError}</p>
              </div>
            ) : pdfDoc ? (
              Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <PdfPageCanvas
                  key={`${datasheet.fileName}-${pageNum}`}
                  pdfDoc={pdfDoc}
                  pageNum={pageNum}
                  containerWidth={containerWidth}
                  zoom={zoom}
                  onVisible={handleVisiblePage}
                  registerRef={registerPageRef}
                />
              ))
            ) : null}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <section
        aria-label="Datasheet Upload and Preview"
        className="flex flex-col gap-3.5 h-full min-h-[460px] lg:min-h-0 min-w-0"
      >
        {/* Top Pastel Sky-Lavender Dropzone */}
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`rounded-2xl border border-dashed px-4 py-4 transition-all cursor-pointer shrink-0 ${
            isDragging
              ? 'bg-gradient-to-br from-sky-100/90 via-blue-100/80 to-indigo-100/80 border-indigo-400'
              : 'bg-gradient-to-br from-[#ECF4FF] via-[#F1F5FF] to-[#F5F2FF] border-sky-300/90 hover:border-indigo-400 hover:shadow-xs'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf,image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-white border border-sky-200/70 shadow-2xs flex items-center justify-center shrink-0 text-sky-600">
              <FileUp className="w-5 h-5 stroke-[1.9]" />
            </div>

            <div className="min-w-0 flex-1 text-left">
              <p className="text-[14px] font-semibold text-slate-800 truncate">
                Drop PDF datasheet or paste image
              </p>
              <p className="text-[12px] text-slate-500 mt-0.5 truncate">
                MCU, sensor, display driver, PMIC, or any IC (Ctrl+V)
              </p>
              <div className="mt-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-indigo-700 min-w-0">
                {isImage ? (
                  <ImageIcon className="w-3.5 h-3.5 shrink-0 text-indigo-500" />
                ) : (
                  <FileText className="w-3.5 h-3.5 shrink-0 text-sky-600" />
                )}
                <span className="truncate">{datasheet.fileName}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom PDF/Image Document Preview Card */}
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] flex flex-col flex-1 min-h-0 overflow-hidden">
          {previewToolbar}
          {previewBody}
        </div>
      </section>

      {/* Fullscreen Preview Modal */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs p-4 sm:p-8 flex items-center justify-center">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden">
            {previewToolbar}
            {previewBody}
          </div>
        </div>
      )}
    </>
  );
}
