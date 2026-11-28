<div align="center">

# GetRegister

**Universal AI Datasheet & Register Parser for Bare-Metal Firmware Engineering**

Extract memory-mapped addresses, bus protocols, register offsets, and bitmask definitions directly from any microcontroller or electronic component datasheet (PDF or image) — streamed line-by-line into production-ready C, C++, or Rust register headers.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Express](https://img.shields.io/badge/Express-4.x-0F172A?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-Realtime-010101?style=flat-square&logo=socketdotio&logoColor=white)](https://socket.io/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-SQLite-C5F74F?style=flat-square&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![Swagger](https://img.shields.io/badge/OpenAPI-3.0-85EA2D?style=flat-square&logo=swagger&logoColor=black)](https://swagger.io/)

</div>

---

<p align="center">
  <img src="docs/getregister-workspace.png" alt="GetRegister Three-Column Workspace" width="100%" />
</p>

---

## Overview

**GetRegister** eliminates manual transcription of silicon register maps from multi-hundred-page datasheets. Upload any component PDF (MCU, TFT/OLED display controller, I2C/SPI sensor, PMIC, ADC/DAC, RF transceiver) or paste a register table screenshot (`Ctrl+V`) to automatically extract addresses, offsets, and bitfields grounded strictly in the source document.

### Core Capabilities

- **Universal Datasheet Extraction** — Automatically detects component part number, bus interface (MMIO, SPI, I2C, 8080 Parallel), base/command addresses, and bitfield masks directly from PDFs or images without hardcoded MCU assumptions.
- **Multi-Page PDF & Image Viewer** — Canvas-based `pdfjs-dist` viewer supporting smooth multi-page scrolling, fit-to-width scaling, zoom controls, page jumping, thumbnail navigation, and clipboard image paste.
- **Real-Time WebSocket Streaming** — Powered by **Socket.IO**, both **Parsing Log** events (`[OK]`, `[INFO]`, `[WARN]`) and generated header lines stream live row-by-row to the browser during AI extraction.
- **Bare-Metal Code Generation & Export** — Generates syntax-highlighted `C (Header)`, `C++ (constexpr Struct)`, or `Rust (PAC/RegisterBlock)` outputs with one-click copy and `.h` / `.hpp` / `.rs` file export.
- **User Accounts & Parsing History** — `scrypt`-hashed authentication with HMAC-signed bearer sessions and **Drizzle ORM** persistence for uploaded datasheets, logs, and generated headers.
- **Interactive Swagger API Docs** — Built-in OpenAPI 3.0 specification and interactive Swagger UI served at `/api/docs`.

---

## Project Structure

```text
getregister/
├── docs/
│   └── getregister-workspace.png    # Full-width application showcase screenshot
├── src/
│   ├── components/
│   │   ├── AuthModal.tsx            # Sign-in / registration modal & account profile
│   │   ├── CodeEditorPanel.tsx      # Syntax-highlighted code viewer, Copy & Export (.h)
│   │   ├── DatasheetPanel.tsx       # Drag & drop / paste uploader + multi-page PDF viewer
│   │   ├── HeaderBar.tsx            # Top navigation bar with History, Swagger & Auth
│   │   ├── HistoryDrawer.tsx        # Slide-over saved parsing sessions & file restore
│   │   ├── ParsingPanel.tsx         # Target language settings & real-time Parsing Log
│   │   ├── SampleDatasheetSheet.tsx # Built-in STM32F4 USART_SR reference sheet
│   │   └── SwaggerModal.tsx         # Embedded Swagger OpenAPI 3.0 documentation viewer
│   ├── db/
│   │   ├── index.ts                 # better-sqlite3 pool & Drizzle ORM bootstrap
│   │   └── schema.ts                # Relational schema (users, sessions, datasheets, parsing_history)
│   ├── server/
│   │   ├── auth.ts                  # scrypt password hashing & HMAC-SHA256 bearer auth
│   │   ├── parser.ts                # Streaming Gemini AI datasheet parser & Socket.IO emitter
│   │   └── swagger.ts               # OpenAPI 3.0.3 REST & WebSocket specification
│   ├── types/
│   │   └── getregister.ts           # Shared TypeScript interfaces & initial sample data
│   ├── App.tsx                      # Root 3-column workspace, Socket.IO & paste handlers
│   ├── index.css                    # Tailwind CSS v4 entry & custom scrollbar styles
│   └── main.tsx                     # React DOM bootstrap
├── server.ts                        # Unified Express + Vite/static + Socket.IO + Swagger server
├── index.html                       # HTML shell, SEO meta tags & Google Fonts
├── metadata.json                    # Applet metadata & server capability declarations
├── package.json                     # Dependencies and npm scripts
├── tsconfig.json                    # TypeScript configuration
├── vite.config.ts                   # Vite bundler & Tailwind v4 plugin configuration
└── .env.example                     # Environment variable template
```

---

## System Architecture

GetRegister runs as a unified full-stack Node.js server on port `3000`, combining REST endpoints, WebSocket streaming, relational persistence, and the React SPA into a single deployable runtime.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                         Browser Client (React 19)                       │
│                                                                         │
│  ┌──────────────────┐   ┌───────────────────┐   ┌────────────────────┐  │
│  │ DatasheetPanel   │   │  ParsingPanel     │   │  CodeEditorPanel   │  │
│  │ PDF.js / Image   │   │  Live Parsing Log │   │  Syntax Highlight  │  │
│  └────────┬─────────┘   └─────────▲─────────┘   └─────────▲──────────┘  │
│           │ POST /api/parse       │ socket.on             │ socket.on   │
│           │ (PDF/Image + socketId)│ ('parse:log')         │ ('parse:    │
└───────────┼───────────────────────┼───────────────────────┼─────────────┘
            │                       │                       │  code:line')
            ▼                       │                       │
┌───────────────────────────────────┴───────────────────────┴─────────────┐
│                Express + Socket.IO Server (server.ts :3000)             │
│                                                                         │
│  ┌──────────────────┐   ┌───────────────────┐   ┌────────────────────┐  │
│  │ Auth Middleware  │   │  Streaming Parser │   │   Swagger UI       │  │
│  │ scrypt + HMAC    │   │  @google/genai    │   │   /api/docs        │  │
│  └────────┬─────────┘   └─────────┬─────────┘   └────────────────────┘  │
│           │                       │                                     │
│           ▼                       ▼                                     │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                 Drizzle ORM + SQLite (data/getregister.db)        │  │
│  │      users  ·  sessions  ·  datasheets  ·  parsing_history        │  │
│  └──────────────────────────────────┬────────────────────────────────┘  │
│                                     ▼                                   │
│                        Local File Store (data/uploads/)                 │
└─────────────────────────────────────────────────────────────────────────┘
```

### Request & Streaming Lifecycle

1. **Client Socket Handshake**: On load, the React app establishes a WebSocket connection via `socket.io-client` (`/socket.io`) and stores its `socketId`.
2. **Datasheet Submission**: Dragging a PDF, pasting an image (`Ctrl+V`), or using the built-in sample sends a `POST /api/parse` request carrying the base64 document, `targetLanguage`, and `socketId`.
3. **Server-Side AI Streaming**: `src/server/parser.ts` streams the document to the Gemini model (`gemini-4-hydrogen`) with strict datasheet-grounding instructions. As chunks arrive, complete lines are immediately emitted over Socket.IO (`parse:log` and `parse:code:line`).
4. **Persistence**: For signed-in engineers, the uploaded datasheet binary is written safely inside `data/uploads/` (validated with `path.resolve` boundary checks), and the parsed logs, metadata, and generated header code are persisted via Drizzle ORM into SQLite (`data/getregister.db`).

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8 | Modular SPA workspace & fast HMR/production bundling |
| **Styling & Icons** | Tailwind CSS v4, Lucide React | Soft-pastel modern light UI & crisp vector iconography |
| **PDF Rendering** | `pdfjs-dist` (local worker) | Multi-page canvas rendering with zoom & lazy page loading |
| **Real-Time** | Socket.IO (`socket.io` / `socket.io-client`) | Bidirectional WebSocket streaming for logs & generated code |
| **Backend** | Node.js, Express 4, `tsx` | Unified API server, Vite middleware (dev), static serving (prod) |
| **AI Engine** | `@google/genai` (`gemini-4-hydrogen`) | Multimodal PDF & image register extraction via `generateContentStream` |
| **Database & ORM** | Drizzle ORM, `better-sqlite3` | Type-safe relational storage for users, sessions, files & history |
| **Authentication** | Node `crypto` (`scrypt` + HMAC-SHA256) | Salted password hashing & signed bearer session tokens |
| **API Docs** | `swagger-ui-express` (OpenAPI 3.0.3) | Interactive REST API explorer at `/api/docs` |

---

## How to Build

### 1. Prerequisites

- **Node.js** `>= 20.x` (or `>= 22.x` recommended)
- **npm** or **bun**
- A valid `GEMINI_API_KEY`

### 2. Environment Setup

Copy the example environment file and configure your secrets:

```bash
cp .env.example .env
```

| Variable | Required | Description |
| :--- | :---: | :--- |
| `GEMINI_API_KEY` | Yes | Server-side API key used by `@google/genai` |
| `SESSION_SECRET` | Recommended | Secret key for signing bearer session tokens (falls back to in-memory random bytes if empty) |
| `APP_URL` | No | Public host URL when deployed behind a proxy |
| `PORT` | No | Server port (defaults to `3000`) |

### 3. Install, Type-Check & Build

```bash
# Install dependencies
npm install

# Run TypeScript type check
npm run lint

# Build frontend production bundle into dist/
npm run build
```

### 4. Run Locally

```bash
# Development mode (Express + Socket.IO + Vite middleware on port 3000)
npm run dev

# Production mode (serves compiled dist/ assets + API + Socket.IO)
NODE_ENV=production npm start
```

Open `http://localhost:3000` for the app and `http://localhost:3000/api/docs` for Swagger API documentation.

---

## How to Deploy

### Standard Node.js / VPS / Docker

1. **Build the client assets** on your build host or inside your container image:
   ```bash
   npm ci
   npm run build
   ```
2. **Set production environment variables** (`NODE_ENV=production`, `GEMINI_API_KEY`, and a persistent `SESSION_SECRET` of at least 16 characters).
3. **Mount persistent storage** for `/app/data` so `data/getregister.db` and `data/uploads/` survive container restarts or redeployments.
4. **Start the server**:
   ```bash
   NODE_ENV=production npm start
   ```
   Ensure your reverse proxy (Nginx, Caddy, Cloud Run, or Load Balancer) forwards WebSocket upgrade headers (`Upgrade` and `Connection: upgrade`) for `/socket.io/` on port `3000`.

### Cloud Run Example

```bash
# Build & deploy with persistent env secrets
gcloud run deploy getregister \
  --source . \
  --port 3000 \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest,SESSION_SECRET=SESSION_SECRET:latest"
```

---

<div align="center">
  <sub>Built for bare-metal embedded & hardware engineers · Interactive API docs available at <code>/api/docs</code></sub>
</div>
