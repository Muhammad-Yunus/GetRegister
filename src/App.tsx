import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { AuthModal } from './components/AuthModal.tsx';
import { CodeEditorPanel } from './components/CodeEditorPanel.tsx';
import { DatasheetPanel } from './components/DatasheetPanel.tsx';
import { HeaderBar } from './components/HeaderBar.tsx';
import { HistoryDrawer } from './components/HistoryDrawer.tsx';
import { ParsingPanel } from './components/ParsingPanel.tsx';
import { SwaggerModal } from './components/SwaggerModal.tsx';
import {
  INITIAL_SAMPLE_CODE,
  INITIAL_SAMPLE_LOGS,
  type LoadedDatasheet,
  type ParsingHistoryItem,
  type ParsingLogEntry,
  type User,
} from './types/getregister.ts';

const SAMPLE_DATASHEET: LoadedDatasheet = {
  fileName: 'USART_SR Register Table.pdf',
  mimeType: 'application/pdf',
  isSample: true,
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const socketRef = useRef<Socket | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [socketId, setSocketId] = useState<string | undefined>(undefined);
  const [user, setUser] = useState<User | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);

  const [datasheet, setDatasheet] = useState<LoadedDatasheet>(SAMPLE_DATASHEET);
  const [targetLanguage, setTargetLanguage] = useState<string>('C (Header)');

  const [logs, setLogs] = useState<ParsingLogEntry[]>(INITIAL_SAMPLE_LOGS);
  const [code, setCode] = useState<string>(INITIAL_SAMPLE_CODE);
  const [registerName, setRegisterName] = useState<string>('USART_TypeDef');
  const [detectedDevice, setDetectedDevice] = useState<string>('STM32F4xx USART1 (APB2 MMIO)');
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [historyItems, setHistoryItems] = useState<ParsingHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState<boolean>(false);

  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [isSwaggerOpen, setIsSwaggerOpen] = useState<boolean>(false);

  // Establish Socket.IO connection for real-time log & code streaming
  useEffect(() => {
    const socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketId(socket.id);
    });

    socket.on('socket:ready', (payload: { socketId?: string }) => {
      if (payload?.socketId) {
        setSocketId(payload.socketId);
      }
    });

    socket.on('parse:log', (entry: ParsingLogEntry) => {
      setLogs((prev) => [...prev, entry]);
    });

    socket.on('parse:code:line', (payload: { lineNumber: number; line: string }) => {
      setCode((prev) => (prev ? `${prev}\n${payload.line}` : payload.line));
    });

    socket.on(
      'parse:complete',
      (payload: { registerName?: string; detectedDevice?: string; code?: string }) => {
        if (payload?.registerName) {
          setRegisterName(payload.registerName);
        }
        if (payload?.detectedDevice) {
          setDetectedDevice(payload.detectedDevice);
        }
        if (typeof payload?.code === 'string' && payload.code.length > 0) {
          setCode(payload.code);
        }
        setIsParsing(false);
      }
    );

    socket.on('parse:error', (payload: { message?: string }) => {
      setParseError(payload?.message || 'Parsing failed.');
      setIsParsing(false);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const loadHistory = useCallback(async (token: string) => {
    setHistoryLoading(true);
    try {
      const res = await fetch('/api/history', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setHistoryItems(Array.isArray(data.items) ? data.items : []);
      }
    } catch (err) {
      console.error('Failed to fetch history:', err);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const handleLoadFile = useCallback(async (file: File) => {
    setParseError(null);
    const validTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    const isPdfByExt = file.name.toLowerCase().endsWith('.pdf');
    if (!validTypes.includes(file.type) && !isPdfByExt) {
      setParseError('Unsupported file format. Please upload a PDF or PNG/JPEG/WEBP image.');
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }

      const objectUrl = URL.createObjectURL(file);
      objectUrlRef.current = objectUrl;

      setDatasheet({
        fileName: file.name || 'pasted_register_table.png',
        mimeType: file.type || (isPdfByExt ? 'application/pdf' : 'image/png'),
        fileBase64: dataUrl,
        objectUrl,
        isSample: false,
      });
      setDetectedDevice(file.name.replace(/\.[^/.]+$/, ''));
    } catch {
      setParseError('Could not read the selected file.');
    }
  }, []);

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            const ext = item.type.split('/')[1] || 'png';
            const pastedFile = new File(
              [blob],
              `Register_Capture_${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.${ext}`,
              { type: item.type }
            );
            handleLoadFile(pastedFile);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleLoadFile]);

  const handleResetToSample = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setDatasheet(SAMPLE_DATASHEET);
    setLogs(INITIAL_SAMPLE_LOGS);
    setCode(INITIAL_SAMPLE_CODE);
    setRegisterName('USART_TypeDef');
    setDetectedDevice('STM32F4xx USART1 (APB2 MMIO)');
    setParseError(null);
  };

  const handleGenerate = async () => {
    if (isParsing) return;
    setParseError(null);
    setIsParsing(true);
    setLogs([]);
    setCode('');

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const activeSocketId = socketRef.current?.id || socketId;

      const res = await fetch('/api/parse', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          fileName: datasheet.fileName,
          mimeType: datasheet.mimeType,
          fileBase64: datasheet.isSample ? undefined : datasheet.fileBase64,
          useSampleDatasheet: datasheet.isSample,
          targetLanguage,
          socketId: activeSocketId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setParseError(data?.error || 'Failed to parse datasheet.');
        setIsParsing(false);
        return;
      }

      if (Array.isArray(data.logs) && data.logs.length > 0) {
        setLogs(data.logs);
      }
      if (typeof data.generatedCode === 'string' && data.generatedCode.length > 0) {
        setCode(data.generatedCode);
      }
      if (data.registerName) {
        setRegisterName(data.registerName);
      }
      if (data.detectedDevice) {
        setDetectedDevice(data.detectedDevice);
      }

      if (authToken) {
        loadHistory(authToken);
      }
    } catch {
      setParseError('Network error while running datasheet parser.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleAuthSuccess = (signedUser: User, token: string) => {
    setUser(signedUser);
    setAuthToken(token);
    loadHistory(token);
  };

  const handleLogout = async () => {
    if (authToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      } catch {
        // Ignore network failure on logout
      }
    }
    setUser(null);
    setAuthToken(null);
    setHistoryItems([]);
  };

  const handleSelectHistory = async (item: ParsingHistoryItem) => {
    setTargetLanguage(item.targetLanguage);
    setLogs(item.logs);
    setCode(item.generatedCode);
    setRegisterName(item.registerName);
    setDetectedDevice(item.detectedDevice);
    setParseError(null);

    if (item.datasheetId && authToken) {
      try {
        const res = await fetch(`/api/datasheets/${item.datasheetId}/file`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.ok) {
          const blob = await res.blob();
          const file = new File([blob], item.fileName, {
            type: blob.type || 'application/pdf',
          });
          await handleLoadFile(file);
          return;
        }
      } catch (err) {
        console.error('Could not reload stored datasheet:', err);
      }
    }

    setDatasheet({
      fileName: item.fileName,
      mimeType: 'application/pdf',
      isSample: true,
    });
  };

  const handleDeleteHistory = async (id: number) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/history/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        setHistoryItems((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (err) {
      console.error('Delete history failed:', err);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[radial-gradient(ellipse_at_top_left,_#EEF4FF_0%,_#F5F7FC_48%,_#F7F5FC_100%)] text-slate-900">
      <HeaderBar
        user={user}
        historyCount={historyItems.length}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenHistory={() => {
          if (authToken) {
            loadHistory(authToken);
          }
          setIsHistoryOpen(true);
        }}
        onOpenSwagger={() => setIsSwaggerOpen(true)}
      />

      <main className="flex-1 p-3.5 sm:p-4 lg:p-5 lg:min-h-0 overflow-x-hidden">
        <div className="h-full grid grid-cols-1 lg:grid-cols-[minmax(0,36fr)_minmax(280px,25fr)_minmax(0,39fr)] gap-4 lg:min-h-0">
          <DatasheetPanel
            datasheet={datasheet}
            onSelectFile={handleLoadFile}
            onResetToSample={handleResetToSample}
          />

          <ParsingPanel
            targetLanguage={targetLanguage}
            onChangeTargetLanguage={setTargetLanguage}
            onGenerate={handleGenerate}
            isParsing={isParsing}
            logs={logs}
            errorMessage={parseError}
          />

          <CodeEditorPanel
            code={code}
            registerName={registerName}
            detectedDevice={detectedDevice}
            targetLanguage={targetLanguage}
            isStreaming={isParsing}
          />
        </div>
      </main>

      <AuthModal
        isOpen={isAuthOpen}
        user={user}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        onLogout={handleLogout}
      />

      <HistoryDrawer
        isOpen={isHistoryOpen}
        user={user}
        items={historyItems}
        loading={historyLoading}
        onClose={() => setIsHistoryOpen(false)}
        onSelect={handleSelectHistory}
        onDelete={handleDeleteHistory}
        onOpenAuth={() => setIsAuthOpen(true)}
      />

      <SwaggerModal isOpen={isSwaggerOpen} onClose={() => setIsSwaggerOpen(false)} />
    </div>
  );
}
