import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { and, desc, eq } from 'drizzle-orm';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import swaggerUi from 'swagger-ui-express';
import { createServer as createViteServer } from 'vite';
import { db, uploadsDir } from './src/db/index.ts';
import { datasheets, parsingHistory, sessions, users } from './src/db/schema.ts';
import {
  AuthRequest,
  createSession,
  hashPassword,
  optionalAuth,
  requireAuth,
  verifyPassword,
} from './src/server/auth.ts';
import { parseDatasheetStream } from './src/server/parser.ts';
import { swaggerDocument } from './src/server/swagger.ts';

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
};

function sanitizeFileName(name: string): string {
  const base = path.basename(name || 'datasheet.pdf').replace(/[^a-zA-Z0-9._ -]/g, '_');
  return base.slice(0, 120) || 'datasheet.pdf';
}

function safeParseLogs(logsJson: string) {
  try {
    const parsed = JSON.parse(logsJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    maxHttpBufferSize: 50 * 1024 * 1024,
  });

  io.on('connection', (socket) => {
    socket.emit('socket:ready', { socketId: socket.id });
  });

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Swagger OpenAPI documentation
  app.get('/api/docs.json', (_req, res) => {
    res.json(swaggerDocument);
  });
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerDocument, {
      customSiteTitle: 'GetRegister API Docs',
      customCss: '.swagger-ui .topbar { display: none }',
    })
  );

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'GetRegister',
      timestamp: new Date().toISOString(),
    });
  });

  // Auth routes
  app.post('/api/auth/register', async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (!name || name.length < 2 || name.length > 80) {
        res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Password must be at least 6 characters.' });
        return;
      }

      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (existing.length > 0) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const inserted = await db
        .insert(users)
        .values({
          email,
          name,
          passwordHash,
          role: 'engineer',
          createdAt: Date.now(),
        })
        .returning({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
        });

      const user = inserted[0];
      const session = await createSession(user.id);

      res.status(201).json({
        token: session.token,
        expiresAt: session.expiresAt,
        user,
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Failed to create account.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const rows = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      const userRecord = rows[0];
      if (!userRecord || !verifyPassword(password, userRecord.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const session = await createSession(userRecord.id);
      res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        user: {
          id: userRecord.id,
          email: userRecord.email,
          name: userRecord.name,
          role: userRecord.role,
        },
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Failed to sign in.' });
    }
  });

  app.post('/api/auth/logout', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (req.sessionId) {
        await db.delete(sessions).where(eq(sessions.id, req.sessionId));
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Logout error:', err);
      res.status(500).json({ error: 'Failed to sign out.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.user });
  });

  // Real-time AI Datasheet Parsing endpoint
  app.post('/api/parse', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const fileName = sanitizeFileName(req.body?.fileName || 'USART_SR Register Table.pdf');
      const mimeType =
        typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : 'application/pdf';
      const fileBase64 = typeof req.body?.fileBase64 === 'string' ? req.body.fileBase64 : undefined;
      const useSampleDatasheet = Boolean(req.body?.useSampleDatasheet);
      const targetLanguage =
        typeof req.body?.targetLanguage === 'string' && req.body.targetLanguage.trim()
          ? req.body.targetLanguage.trim().slice(0, 60)
          : 'C (Header)';
      const socketId =
        typeof req.body?.socketId === 'string' ? req.body.socketId.trim() : undefined;

      if (!useSampleDatasheet && !fileBase64) {
        res.status(400).json({ error: 'Please upload a PDF/image datasheet or select the sample sheet.' });
        return;
      }

      if (fileBase64 && !ALLOWED_MIME_TO_EXT[mimeType]) {
        res.status(400).json({
          error: 'Unsupported file type. Upload a PDF document or PNG/JPEG/WEBP image.',
        });
        return;
      }

      const result = await parseDatasheetStream(
        {
          fileName,
          mimeType,
          fileBase64,
          useSampleDatasheet,
          targetLanguage,
          socketId,
        },
        io
      );

      let savedHistoryId: number | null = null;
      let savedDatasheetId: number | null = null;

      if (req.user) {
        if (fileBase64 && ALLOWED_MIME_TO_EXT[mimeType]) {
          const cleanBase64 = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
          const fileBuffer = Buffer.from(cleanBase64, 'base64');
          const ext = ALLOWED_MIME_TO_EXT[mimeType];
          const storedName = `${crypto.randomUUID()}${ext}`;
          const targetPath = path.resolve(uploadsDir, storedName);

          if (!targetPath.startsWith(uploadsDir + path.sep)) {
            throw new Error('Invalid storage path.');
          }

          await fs.promises.writeFile(targetPath, fileBuffer);
          const dsRows = await db
            .insert(datasheets)
            .values({
              userId: req.user.id,
              fileName,
              mimeType,
              fileSize: fileBuffer.length,
              storagePath: storedName,
              createdAt: Date.now(),
            })
            .returning({ id: datasheets.id });
          savedDatasheetId = dsRows[0]?.id ?? null;
        }

        const historyRows = await db
          .insert(parsingHistory)
          .values({
            userId: req.user.id,
            datasheetId: savedDatasheetId,
            fileName,
            mcuFamily: result.detectedDevice,
            targetLanguage,
            registerName: result.registerName,
            baseAddress: result.baseAddress,
            bitfieldCount: result.bitfieldCount,
            parsingLogsJson: JSON.stringify(result.logs),
            generatedCode: result.code,
            createdAt: Date.now(),
          })
          .returning({ id: parsingHistory.id });
        savedHistoryId = historyRows[0]?.id ?? null;
      }

      res.json({
        id: savedHistoryId,
        datasheetId: savedDatasheetId,
        fileName,
        detectedDevice: result.detectedDevice,
        targetLanguage,
        registerName: result.registerName,
        baseAddress: result.baseAddress,
        bitfieldCount: result.bitfieldCount,
        logs: result.logs,
        generatedCode: result.code,
        createdAt: Date.now(),
      });
    } catch (err: unknown) {
      console.error('Parse endpoint error:', err);
      const message =
        err instanceof Error ? err.message : 'Failed to parse datasheet.';
      res.status(500).json({ error: message });
    }
  });

  // Saved Parsing History routes (authenticated)
  app.get('/api/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(parsingHistory)
        .where(eq(parsingHistory.userId, req.user!.id))
        .orderBy(desc(parsingHistory.createdAt))
        .limit(50);

      const items = rows.map((row) => ({
        id: row.id,
        datasheetId: row.datasheetId,
        fileName: row.fileName,
        detectedDevice: row.mcuFamily,
        targetLanguage: row.targetLanguage,
        registerName: row.registerName,
        baseAddress: row.baseAddress,
        bitfieldCount: row.bitfieldCount,
        logs: safeParseLogs(row.parsingLogsJson),
        generatedCode: row.generatedCode,
        createdAt: row.createdAt,
      }));

      res.json({ items });
    } catch (err) {
      console.error('List history error:', err);
      res.status(500).json({ error: 'Failed to load parsing history.' });
    }
  });

  app.get('/api/history/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid history ID.' });
        return;
      }

      const rows = await db
        .select()
        .from(parsingHistory)
        .where(and(eq(parsingHistory.id, id), eq(parsingHistory.userId, req.user!.id)))
        .limit(1);

      const row = rows[0];
      if (!row) {
        res.status(404).json({ error: 'Parsing history entry not found.' });
        return;
      }

      res.json({
        id: row.id,
        datasheetId: row.datasheetId,
        fileName: row.fileName,
        detectedDevice: row.mcuFamily,
        targetLanguage: row.targetLanguage,
        registerName: row.registerName,
        baseAddress: row.baseAddress,
        bitfieldCount: row.bitfieldCount,
        logs: safeParseLogs(row.parsingLogsJson),
        generatedCode: row.generatedCode,
        createdAt: row.createdAt,
      });
    } catch (err) {
      console.error('Get history error:', err);
      res.status(500).json({ error: 'Failed to load parsing entry.' });
    }
  });

  app.delete('/api/history/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid history ID.' });
        return;
      }

      const deleted = await db
        .delete(parsingHistory)
        .where(and(eq(parsingHistory.id, id), eq(parsingHistory.userId, req.user!.id)))
        .returning({ id: parsingHistory.id });

      if (deleted.length === 0) {
        res.status(404).json({ error: 'Parsing history entry not found.' });
        return;
      }

      res.json({ ok: true });
    } catch (err) {
      console.error('Delete history error:', err);
      res.status(500).json({ error: 'Failed to delete parsing entry.' });
    }
  });

  app.get('/api/history/:id/export', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid history ID.' });
        return;
      }

      const rows = await db
        .select()
        .from(parsingHistory)
        .where(and(eq(parsingHistory.id, id), eq(parsingHistory.userId, req.user!.id)))
        .limit(1);

      const row = rows[0];
      if (!row) {
        res.status(404).json({ error: 'Parsing history entry not found.' });
        return;
      }

      const safeHeaderName =
        row.registerName.replace(/[^A-Za-z0-9_]/g, '_').toLowerCase() || 'registers';
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeHeaderName}.h"`
      );
      res.send(row.generatedCode);
    } catch (err) {
      console.error('Export header error:', err);
      res.status(500).json({ error: 'Failed to export header file.' });
    }
  });

  app.get('/api/datasheets/:id/file', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid datasheet ID.' });
        return;
      }

      const rows = await db
        .select()
        .from(datasheets)
        .where(and(eq(datasheets.id, id), eq(datasheets.userId, req.user!.id)))
        .limit(1);

      const ds = rows[0];
      if (!ds) {
        res.status(404).json({ error: 'Datasheet file not found.' });
        return;
      }

      const resolvedPath = path.resolve(uploadsDir, path.basename(ds.storagePath));
      if (!resolvedPath.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolvedPath)) {
        res.status(404).json({ error: 'Stored datasheet file is unavailable.' });
        return;
      }

      res.setHeader('Content-Type', ds.mimeType);
      res.sendFile(resolvedPath);
    } catch (err) {
      console.error('Serve datasheet error:', err);
      res.status(500).json({ error: 'Failed to retrieve datasheet.' });
    }
  });

  // Vite middleware in development, static dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`GetRegister server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
