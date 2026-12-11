<a id="top"></a>

<div align="center">

<img src="./public/favicon.svg" alt="SamadhanPoint Emblem" width="84" height="84" />

# SamadhanPoint

### *Turning Concerns into Solutions*

**Multilingual 24-Ward Civic Grievance Redressal, Live Voice Civic Guide, Smart NLP Triage & Municipal SLA Command Platform**

<p>
  <a href="https://ais-pre-yqupbmw3gik3oupcqieoao-774161828322.asia-southeast1.run.app" target="_blank">
    <img src="https://img.shields.io/badge/Live%20Portal-Open%20App-0D3B4C?style=for-the-badge&logo=googlecloud&logoColor=white" alt="Open Live Portal" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-1E6A7C?style=for-the-badge" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/React-19.3-141A1F?style=for-the-badge&logo=react&logoColor=58B8C7" alt="React 19.3" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-141A1F?style=for-the-badge&logo=typescript&logoColor=58B8C7" alt="TypeScript 5.8" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-4.3-141A1F?style=for-the-badge&logo=tailwindcss&logoColor=58B8C7" alt="Tailwind CSS 4.3" />
  <img src="https://img.shields.io/badge/Vite-6.4-141A1F?style=for-the-badge&logo=vite&logoColor=58B8C7" alt="Vite 6.4" />
  <img src="https://img.shields.io/badge/Express-4.22-141A1F?style=for-the-badge&logo=express&logoColor=white" alt="Express 4.22" />
  <img src="https://img.shields.io/badge/PostgreSQL-Ready-0D3B4C?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Leaflet-Interactive%20Map-199900?style=for-the-badge&logo=leaflet&logoColor=white" alt="Leaflet Maps" />
  <img src="https://img.shields.io/badge/PWA-Offline%20Ready-0F766E?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA Ready" />
</p>

<p>
  <a href="#-overview">Overview</a> •
  <a href="#-interactive-architecture">Architecture</a> •
  <a href="#-multilingual-data-flow">Multilingual Pipeline</a> •
  <a href="#-key-capabilities">Capabilities</a> •
  <a href="#-role-based-governance-8-tiers">RBAC Matrix</a> •
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-interactive-api-explorer">API Explorer</a> •
  <a href="#-security-safeguards">Security</a> •
  <a href="#-license">License</a>
</p>

<br />

<img src="./public/og-share.jpg" alt="SamadhanPoint — Mumbai 24-Ward Civic Grievance Redressal Portal" width="100%" />

</div>

---

## 🏛️ Overview

**SamadhanPoint** is a full-stack civic grievance redressal and municipal operations platform built for transparent urban governance across all **24 administrative wards** of Mumbai.

| Pillar | What It Delivers |
| :--- | :--- |
| **🗣️ Unified Civic Guide** | Post-login conversational assistant combining **live Indian female voice** and text chat to guide citizens step-by-step through filing, tracking, and resolving civic issues. |
| **🌐 End-to-End Multilingual** | Full interface switching across **English, Hindi (हिन्दी), Marathi (मराठी), and Bhojpuri (भोजपुरी)** — complaints filed in any language are normalized to canonical English on the server and automatically rendered in each staff member's preferred language. |
| **✨ 50-Word NLP Refinement** | Understands citizen intent and transforms rough notes into clear, formal complaints (capped at 50 words) with automatic department classification and duplicate detection. |
| **📍 Interactive Leaflet Minimap** | One-tap GPS detection, interactive pin placement, and OpenStreetMap/Nominatim reverse-geocoding mapped directly to Mumbai's 24 municipal wards. |
| **🛡️ 8-Tier RBAC & SLA Command** | Role-scoped dashboards for Citizens, Field Workers, Triage Officers, Ward Heads, Department Heads, Zonal Admins, Municipal Authorities, and Compliance Auditors. |

---

## 🗺️ Interactive Architecture

### 1. Full-Stack System Blueprint

```mermaid
flowchart TB
    subgraph Client["📱 Multilingual Web & Installable PWA (React 19 + Tailwind CSS 4)"]
        direction LR
        Portals["8-Tier Role Portals\n(EN · HI · MR · BHO)"]
        Guide["Unified Civic Guide\n(Live Voice + Chat · Post-Login)"]
        Map["Interactive Leaflet Minimap\n(GPS + Pin + Ward Resolver)"]
        Offline["Service Worker & IndexedDB\nOffline Auto-Sync Queue"]
    end

    subgraph Perimeter["🛡️ Security & Perimeter Middleware"]
        direction LR
        Origin["Trusted-Origin CORS &\nHelmet Headers"]
        Guard["JWT Sessions + BCrypt +\nCSRF Token Guard"]
        WAF["Parameterized Queries +\nTiered Rate Limiters"]
        RBAC["8-Tier RBAC & Ownership\nEnforcement"]
    end

    subgraph Server["⚙️ Express 4 TypeScript Gateway (server.ts)"]
        direction LR
        GrievanceAPI["Grievance, NLP Refinement &\nSLA Escalation Engine"]
        VoiceWS["Live Voice WebSocket &\nSpeech Synthesis Proxy"]
        TranslateAPI["Canonical English Storage &\nPer-Role Translation"]
        AdminAPI["24-Ward Governance &\nHMAC Audit Ledger"]
    end

    subgraph Services["☁️ Persistence, AI & Open Geo Services"]
        direction LR
        Gemini["Google Gemini AI\n(Server-Side Proxy)"]
        PG[("PostgreSQL Pool\n(Resilient In-Memory Fallback)")]
        OSM["OpenStreetMap Nominatim &\nOpen-Meteo Weather"]
        SMTP["Nodemailer SMTP\n(OTP & Alerts)"]
    end

    Client -->|HTTPS / WSS + Session Cookie + CSRF| Perimeter
    Perimeter --> Server
    GrievanceAPI --> Gemini
    VoiceWS --> Gemini
    TranslateAPI --> Gemini
    GrievanceAPI --> PG
    AdminAPI --> PG
    GrievanceAPI --> OSM
    AdminAPI --> SMTP
```

---

## 🌐 Multilingual Data Flow

Citizens write or speak comfortably in their regional language while municipal operations remain consistent, searchable, and legible for every role.

```mermaid
flowchart LR
    A["👤 Citizen Files Complaint\n(e.g., Marathi / Hindi / Bhojpuri)"] --> B["✨ NLP Intent & 50-Word\nRefinement Engine"]
    B --> C["🗂️ Canonical English Storage\n(PostgreSQL / Server Store)"]
    C --> D["👤 Citizen Portal\nRendered in Citizen's Language"]
    C --> E["📋 Ward Officer / Admin\nRendered in Officer's Language"]
    C --> F["🛠️ Field Worker\nRendered in Worker's Language"]
```

### Grievance Lifecycle & SLA Tracking

```mermaid
sequenceDiagram
    autonumber
    actor Citizen
    participant App as SamadhanPoint Portal
    participant NLP as NLP Refinement & Triage
    participant API as Express Gateway & SLA Engine
    participant Staff as Ward Officer / Field Worker

    Citizen->>App: Describe issue (Text / Civic Guide Voice + Photo + Map Pin)
    App->>NLP: Refine meaning (<= 50 words) + detect category & duplicates
    NLP-->>App: Structured complaint + canonical English record
    App->>API: POST /api/grievances (Server issues monotonic tracking ID)
    API-->>Staff: Dispatch to Ward / Department queue with live SLA timer
    Staff->>API: Update progress, attach before/after proof & mark resolved
    API-->>Citizen: Real-time status update & satisfaction rating
```

---

## ✨ Key Capabilities

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🎙️ Unified Post-Login Civic Guide</h3>
      <ul>
        <li>Single streamlined launcher visible after sign-in — combines <strong>Live Voice</strong> and <strong>Text Chat</strong> in one drawer.</li>
        <li>Warm <strong>Indian female voice</strong> with natural Hindi, Marathi, Bhojpuri, and English conversational support.</li>
        <li>Step-by-step agentic guidance to gather issue details, confirm location, file complaints, and look up tracking IDs.</li>
        <li>Strict civic-domain guardrails keep conversations focused, respectful, and accurate.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>📝 Smart Citizen Intake & Minimap</h3>
      <ul>
        <li>Expanded complaint editor with one-click <strong>NLP refinement</strong> that extracts core meaning into a concise <strong>50-word</strong> formal grievance.</li>
        <li><strong>Interactive Leaflet Minimap</strong> with click-to-pin, address search, GPS lock, and automatic 24-ward detection.</li>
        <li>Built-in <strong>photo uploader & cropper</strong> plus <strong>offline PWA queue</strong> with automatic background sync.</li>
        <li>Safe iframe-based printable reports & PDF exports without popups.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🏛️ 24-Ward Governance Guardrails</h3>
      <ul>
        <li>Enforces <strong>1 Ward Head per Municipal Ward</strong> (24 wards) and <strong>1 Department Head per Department</strong> across UI, API, and database layers.</li>
        <li>Server-side role ownership checks prevent citizens from altering staff-controlled fields or escalating privileges.</li>
        <li>Immutable root administrator protection and tamper-evident HMAC audit trail.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>📊 Real-Time SLA Analytics & Accessibility</h3>
      <ul>
        <li>Interactive <strong>Recharts</strong> dashboards for SLA breach trends, resolution curves, and predictive ward hotspots.</li>
        <li>Live local weather & air-quality civic header widget powered by Open-Meteo.</li>
        <li>Adaptive <strong>Light & Dark themes</strong>, mobile bottom navigation, and <code>⌘K</code> global command search.</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🧭 Role-Based Governance (8 Tiers)

```mermaid
graph TD
    SA["👑 Admin / Authority\n(Citywide Oversight & Policy)"]
    ZA["🗺️ Zonal Admin\n(Multi-Ward Zone Command)"]
    WH["📍 Ward Head\n(1 per Ward · 24 Wards)"]
    DH["🏢 Department Head\n(1 per Department)"]
    OF["📋 Triage Officer\n(Deduplication & Dispatch)"]
    WK["🛠️ Field Worker\n(On-Site Resolution & Photo Proof)"]
    AU["🔍 Auditor\n(Read-Only Compliance & Audit Trail)"]
    CZ["👤 Citizen\n(File, Track, Appeal & Rate)"]

    SA --> ZA
    SA --> DH
    SA -.-> AU
    ZA --> WH
    WH --> OF
    DH --> OF
    OF --> WK
    CZ -->|Submits & Tracks| OF
```

<details>
<summary><strong>📋 Expand 8-Tier Role Capabilities & Access Scope</strong></summary>

| Role | Primary Workspace | Scope & Key Permissions |
| :--- | :--- | :--- |
| **Citizen** | Citizen Portal & Civic Guide | File grievances, refine via NLP, pin map location, track live status, submit feedback or appeal |
| **Field Worker** | Mobile Repair Queue | View assigned tasks, log field updates, upload before/after resolution proof |
| **Triage Officer** | Triage & Dispatch Desk | Validate categories, link duplicate cases, assign grievances to field workers |
| **Ward Head** | Ward Executive Console | Monitor ward SLA health, manage escalations (enforced 1 per ward) |
| **Department Head** | Department Command | Track citywide department KPIs and SLA compliance (enforced 1 per department) |
| **Zonal Admin** | Multi-Ward Zone Hub | Supervise grouped wards, provision ward staff within zone boundaries |
| **Admin / Authority** | Citywide Command Center | Full municipal analytics, RBAC user management, SMTP settings, security audit ledger |
| **Auditor** | Compliance & Audit Suite | Read-only verification of authentication logs, SLA performance, and security trails |

> **Demo Access**: In development/preview environments, the landing screen provides **1-Click Demo Access** personas for every role without exposing credentials in source documentation. For production deployments, provision accounts securely via environment secrets and the Admin User Management console.

</details>

---

## 🛠️ Tech Stack & Project Explorer

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19.3, TypeScript 5.8, Tailwind CSS 4.3, Vite 6.4, Lucide React, Recharts 3.11, Leaflet 1.9, `react-easy-crop` |
| **Backend** | Node.js, Express 4.22, WebSockets (`ws`), `tsx`, ESBuild (`dist/server.cjs`) |
| **AI & Voice** | Server-side `@google/genai` (NLP refinement, translation, triage, live voice guidance & speech synthesis) |
| **Database** | PostgreSQL (`pg` Pool with parameterized SQL) + resilient automatic in-memory fallback |
| **Geo & Weather** | OpenStreetMap Nominatim (server-proxied) & Open-Meteo Forecast / AQI |
| **Security & Ops** | `helmet`, `bcryptjs`, `jsonwebtoken`, `express-rate-limit`, `zod`, CSRF double-submit cookies, Nodemailer SMTP, PWA Service Worker |

<details>
<summary><strong>📂 Expand Repository Structure</strong></summary>

```text
SamadhanPoint/
├── api/
│   └── middleware/              # authGuard (JWT + RBAC + sanitization) & tiered rateLimiter
├── lib/                         # Shared RBAC matrix & monotonic tracking ID generator
├── locales/                     # Complete UI translations (en.json, hi.json, mr.json, bho.json)
├── public/                      # PWA manifest, service worker, icons, og-share.jpg, robots.txt, sitemap.xml
├── src/
│   ├── components/              # Role dashboards, CitizenPortal, LiveVoiceCivicGuide, LocationMinimap, charts
│   ├── context/                 # LanguageContext, ThemeContext, TTSContext
│   ├── data/                    # Initial civic seed records
│   ├── hooks/                   # useDocumentSEO, useGrievanceClassifier, useModalTheme, usePWAInstall, useRateLimit
│   ├── lib/
│   │   ├── db/pg.ts             # Parameterized PostgreSQL data layer
│   │   ├── server/              # aiGuardrails.ts, liveVoiceAgent.ts, smtpMailer.ts
│   │   └── ...                  # csrf.ts, dataSync.ts, liveAudioEngine.ts, apiContentTranslator.ts
│   ├── utils/                   # Export, masking, offlineQueue, pincodeLookup, Mumbai ward polygons
│   ├── App.tsx                  # Root application shell & role routing
│   └── main.tsx                 # React 19 entry point
├── server.ts                    # Express API gateway, WebSocket voice relay & static SPA server
├── schema.sql                   # PostgreSQL schema & indexes
├── .env.example                 # Safe environment variable template (zero secrets)
├── .gitignore                   # Ignores secrets, builds, workspace metadata, logs & IDE files
├── LICENSE                      # MIT License
└── package.json                 # Dev, lint, build & production start scripts
```

</details>

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** `20+` (recommended) and **npm** `9+`
- *(Optional)* **PostgreSQL** (`DATABASE_URL`) — runs seamlessly with an automatic in-memory store if omitted
- *(Optional)* **Google Gemini API Key** (`GEMINI_API_KEY`) for live Civic Guide voice, NLP refinement, and AI triage

### 1. Clone, Install & Configure

```bash
git clone <your-repository-url>
cd samadhanpoint
npm install
cp .env.example .env
```

<details>
<summary><strong>⚙️ Expand Environment Variables Reference</strong></summary>

| Variable | Required | Default | Purpose |
| :--- | :---: | :--- | :--- |
| `GEMINI_API_KEY` | Recommended | `""` | Server-side key for Civic Guide, NLP refinement, translation & triage |
| `DATABASE_URL` | Optional | `""` | PostgreSQL connection string (`postgresql://user:pass@host:5432/db?sslmode=require`) |
| `JWT_SECRET` | Production | *(dev fallback)* | Strong random secret (32+ chars) for signing session tokens |
| `APP_SECRET` | Production | *(auto-generated)* | Secret key for HMAC audit trail integrity |
| `APP_URL` | Production | `""` | Canonical public URL used for CORS trust & SEO metadata |
| `PORT` | Optional | `3000` | Server port |
| `NODE_ENV` | Optional | `development` | Set to `production` in deployed environments |
| `SMTP_HOST` / `PORT` / `USER` / `PASS` | Optional | `""` | Mail server credentials for OTP & alert emails |

</details>

### 2. Run Locally

```bash
npm run dev
```

Visit **[http://localhost:3000](http://localhost:3000)**.

### 3. Type-Check, Build & Deploy

```bash
# TypeScript verification
npm run lint

# Build frontend bundle + single-file Node server (dist/server.cjs)
npm run build

# Start production server
NODE_ENV=production npm start
```

---

## 📡 Interactive API Explorer

<details>
<summary><strong>🔐 Authentication & Session Routes</strong></summary>

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/csrf-token` | Public | Issues CSRF protection cookie & token |
| `POST` | `/api/auth/register` | Public | Registers a new citizen account (`bcrypt` hashed) |
| `POST` | `/api/auth/login` | Public | Authenticates credentials & sets signed session cookie |
| `POST` | `/api/auth/demo-login` | Preview | Issues demo persona session for role exploration |
| `GET` | `/api/auth/verify` | Authenticated | Validates active session state |
| `POST` | `/api/auth/refresh` | Authenticated | Refreshes active session token |
| `POST` | `/api/auth/logout` | Authenticated | Revokes and clears active session |
| `POST` | `/api/auth/change-password` | Authenticated | Updates password after verifying current password |
| `POST` | `/api/auth/send-otp` / `verify-otp` | Public | Email OTP issuance and verification |
| `POST` | `/api/auth/forgot-password` / `reset-password` | Public | Account recovery workflow |

</details>

<details>
<summary><strong>📋 Grievances, Field Operations & Public Tracking</strong></summary>

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/grievances` | Role-Scoped | Lists grievances scoped to the authenticated user's role |
| `POST` | `/api/grievances` | Authenticated / Guest | Submits a grievance with server-generated tracking code |
| `POST` | `/api/grievances/sync` | Authenticated / Guest | Batch-syncs offline queued PWA grievances |
| `GET` | `/api/grievances/track/:query` | Public | Tracks a grievance by tracking code |
| `GET` | `/api/grievances/my-complaints` | Citizen | Retrieves the citizen's submitted complaints |
| `GET` | `/api/grievances/my-tasks` | Worker / Officer | Retrieves assigned field tasks |
| `GET` | `/api/grievances/ward` | Ward / Admin / Auditor | Ward-scoped grievance queue |
| `GET` | `/api/grievances/department` | Dept / Admin / Auditor | Department-scoped grievance queue |
| `PUT` | `/api/grievances/:id` | Authenticated | Role-checked updates (staff fields locked from citizen edits) |
| `DELETE` | `/api/grievances/:id` | Admin / Authority | Deletes a grievance record |

</details>

<details>
<summary><strong>🤖 Civic Guide AI, NLP Refinement, Translation & Voice</strong></summary>

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/nlp/refine-complaint` | Rate-Limited | Refines rough citizen text into a concise <=50-word complaint |
| `POST` | `/api/triage/analyze` | Rate-Limited | Classifies department, urgency, SLA tier & duplicates |
| `POST` | `/api/translate` / `/api/translate/batch` | Public | Translates grievance fields into the viewer's preferred language |
| `POST` | `/api/assistant/chat` | Authenticated | Post-login Civic Guide conversational assistant |
| `GET` | `/api/voice/voices` | Authenticated | Returns configured Indian female Civic Guide voice profile |
| `POST` | `/api/voice/speak` | Authenticated | Server-proxied natural speech synthesis |
| `POST` | `/api/ai/analyze-photo` | Authenticated | Civic photo issue analysis |
| `WS` | `/ws/civic-guide` | Authenticated | Bidirectional real-time voice session relay |

</details>

<details>
<summary><strong>🌍 Geo, Weather, Analytics & Administration</strong></summary>

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/geo/reverse` & `/api/geo/search` | Public | Proxied OpenStreetMap Nominatim geocoding & ward lookup |
| `GET` | `/api/weather` | Public | Live Mumbai weather & AQI telemetry via Open-Meteo |
| `GET` | `/api/public/ward-summary` | Public | Aggregated public 24-ward transparency summary |
| `GET` | `/api/analytics` | Staff / Admin / Auditor | Citywide & ward-level SLA metrics and trends |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/managed-users` | Admin / Zonal Admin | RBAC user management with 1-Head-per-Ward/Dept guardrails |
| `GET` / `POST` | `/api/smtp/status` & `/api/smtp/configure` | Admin / Authority | Mail server diagnostics & configuration |
| `GET` | `/api/security/audit-trail` | Admin / Auditor / Dept | Security perimeter & audit ledger |
| `GET` | `/api/health` & `/api/health/db` | Public | Live runtime and database health endpoints |

</details>

---

## 🔒 Security Safeguards

- **Trusted-Origin CORS & Headers**: Credentialed cross-origin access is limited strictly to the application host, configured `APP_URL`, and local development origins, paired with `helmet` security headers.
- **Zero Exposed Secrets**: API keys, database URLs, signing secrets, and SMTP credentials stay server-side in environment variables and are excluded from version control via `.gitignore`.
- **Role & Ownership Enforcement**: Authenticated password updates verify the current password, user directory responses strip all password fields across every role, citizens cannot elevate roles or alter staff-controlled grievance fields, and mail server routes are restricted to admins.
- **Parameterized SQL & Input Protection**: PostgreSQL queries use positional placeholders (`$1..$N`), payloads are validated with `zod`, and HTML interpolated into printable reports, PDF exports, and emails is strictly escaped.
- **Responsible Disclosure**: See [`public/.well-known/security.txt`](./public/.well-known/security.txt).

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for full details.

<div align="center">
  <br />
  <sub>Built for transparent, multilingual civic governance across Mumbai's 24 wards • <strong>SamadhanPoint</strong></sub>
  <br />
  <a href="#top">↑ Back to top</a>
</div>
