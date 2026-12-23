<div align="center">

<img src="public/logo.png" alt="Academiq Logo" width="88" height="88" />

# Academiq — Education & Online Mock Test Suite

**All-in-one, secure, bilingual (English / Hindi), and offline-capable platform for schools, coaching institutes, teachers, students, and parents.**

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.4-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Express](https://img.shields.io/badge/Express-4.22-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline_Ready-5A0FC8?logo=pwa&logoColor=white)](public/manifest.json)

[Live App](https://ais-pre-ttisyaukc7ozkiwa2gtkra-40782943949.asia-southeast1.run.app) · [Privacy Policy](https://ais-pre-ttisyaukc7ozkiwa2gtkra-40782943949.asia-southeast1.run.app/privacy-policy) · [Security Policy](SECURITY.md) · [Request Passcode](mailto:alokkumar02012@gmail.com?subject=Request%20for%20Official%20Institution%20Passcode%20%E2%80%94%20Academiq%20Access)

<br />

<img src="public/store/feature-graphic.jpg" alt="Academiq Feature Graphic" width="100%" />

</div>

---

## Demo Screenshots

| Teacher Command Dashboard | Student Portal & Notes Library |
| :---: | :---: |
| <img src="public/store/screenshot-1-teacher.jpg" alt="Teacher Command Dashboard" width="100%" /> | <img src="public/store/screenshot-2-student.jpg" alt="Student Portal and Offline Study Notes" width="100%" /> |
| *Manage rosters, daily attendance, marksheets, and activity* | *Offline-ready PDF notes, assignments, and daily study streaks* |

| Timed CBT Mock Test Simulator | Parent Portal & Progress Report |
| :---: | :---: |
| <img src="public/store/screenshot-3-cbt-test.jpg" alt="CBT Mock Test Simulator" width="100%" /> | <img src="public/store/screenshot-4-parent.jpg" alt="Parent Portal and Weekly Progress Report" width="100%" /> |
| *Live timer, color-coded question palette, instant scorecards* | *Attendance ring, weekly marks trends, leave & PTM requests* |

> **Tip:** To embed an animated walkthrough GIF later, record a 20–30 second screen capture of the live demo, export it to `public/store/demo.gif`, and place `![Academiq Demo](public/store/demo.gif)` directly above this table.

---

## Features

### Teacher & School Portal
- **Class & Student Management:** Organize classes, create student accounts, bulk import via CSV, and reset credentials securely.
- **Attendance & Marksheets:** Mark daily attendance in seconds, manage subject marks, and export printable reports/PDFs.
- **CBT Mock Test Builder:** Create timed computer-based exams with reusable question banks, admit card configuration, and auto-grading.
- **Study Notes & Assignments:** Share PDFs, lecture notes, homework deadlines, announcements, and class photo galleries.
- **Doubt Resolution & Collaboration:** Answer student doubts, collaborate with faculty, and send one-tap parent updates via WhatsApp or email.
- **Year-End Promotion:** Promote classes cleanly while archiving past session attendance, marks, and badges.

### Student Portal
- **Offline Study Library:** Browse and review teacher-curated notes and PDFs even during low or no internet connectivity.
- **CBT Exam Simulator:** Attempt timed mock tests with question palettes, review markers, instant scorecards, and performance analytics.
- **Daily Growth Tools:** Built-in Study Planner, homework tracker, attendance history, exam results, streaks, and badges.
- **Moderated Peer Community:** Class-specific study rooms with full teacher visibility.

### Parent Portal
- **Dedicated Parent Login:** View child attendance, exam scores, and weekly progress reports in one calm view.
- **Leave & PTM Requests:** Submit leave applications and track parent-teacher meeting schedules directly in the app.

### Platform Admin Console
- **Multi-School Overview:** Manage tenant schools, branding studio previews, vault backup/restore, health radar, and security activity.
- **Audit Log API:** Track authentication events, refresh token reuse revocation, rate-limit events, and administrative actions.

### Experience & Accessibility
- **Bilingual UI:** Switch anytime between **English** and **Hindi** (`EN / हिं`).
- **One-Click Live Demo:** Explore Teacher, Student, and Parent portals immediately without needing an Institution Passcode.
- **Installable PWA:** Works smoothly on Android, iOS, and desktop with offline caching via IndexedDB and `localStorage`.

---

## Security Highlights

- **Strong Hashing & Secrets:** `bcrypt` password hashing (cost `12`), CSPRNG temporary passwords, and environment-driven configuration (zero hardcoded secrets or passcodes).
- **Session Hardening:** Short-lived (`15m`) HS256 JWT access tokens held in memory on the client, paired with rotating `HttpOnly` refresh cookies and automatic family revocation on token reuse.
- **Rate Limiting & Lockout:** Sliding-window rate limits on `/api` and authentication routes (`429`), plus progressive account lockout after repeated failed logins.
- **Strict Isolation & Authorization:** School-level tenant isolation, role-based guards, ownership checks on doubts/sessions, and safe input/upload validation.
- **HTTP & CORS Protection:** Strict CORS allowlist, CSRF origin validation on cookie endpoints, tight per-route body-size limits, `CSP`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, and `CORP` headers.
- **Data Privacy & At-Rest Hygiene:** Zero third-party ad trackers, plaintext password scrubbing, `0700`/`0600` local data directory permissions, optional AES-256-GCM encryption at rest (`DATA_ENCRYPTION_KEY`), and structured audit logging.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.8, Vite 6.4, Tailwind CSS 4, Lucide Icons, Motion, jsPDF, `vite-plugin-pwa` |
| **Backend** | Node.js, Express 4.22, TypeScript (`tsx` in dev, `esbuild` bundle in prod), `jsonwebtoken`, `bcryptjs`, `nodemailer` |
| **Database & Persistence** | PostgreSQL / Cloud SQL (`pg`, Drizzle ORM) + encrypted-ready local snapshot mirror + IndexedDB offline cache |
| **Optional Services** | Gemini API (`@google/genai`), SMTP email delivery |

---

## Project Structure

```text
.
├── api/                    # Serverless / deployment entry helpers
├── public/                 # Static assets, PWA icons, manifest, sitemap, store screenshots
│   └── store/              # Feature graphic & app screenshots
├── server/                 # Express backend
│   ├── routes/             # Auth, teacher, student, parent, common, chatbot, super-admin routes
│   ├── services/           # Admin notification & background sync helpers
│   ├── auth.ts             # JWT, refresh rotation, bcrypt & role guards
│   ├── cloudSqlPersistence.ts
│   ├── db.ts               # Schema defaults, scrubbing & audit log sink
│   ├── security.ts         # Rate limiter, lockout, CORS/CSRF, validation, AES-256-GCM
│   └── seoMiddleware.ts    # Dynamic SEO meta tags, canonical URLs, sitemap & robots.txt
├── src/                    # React frontend
│   ├── components/         # Admin, Auth, Common, Parent, Student & Teacher modules
│   ├── context/            # AuthContext & PreferencesContext (EN/HI)
│   ├── seo/                # Route SEO metadata (`routes.json`)
│   ├── services/           # API client (in-memory token + auto-refresh) & offline storage
│   └── utils/              # RBAC, i18n, validation & image helpers
├── server.ts               # Main Express + Vite dev / static prod entrypoint
├── .env.example            # Environment variable template (no secrets)
└── package.json            # Scripts & dependencies
```

---

## Getting Started (Local Installation)

### Prerequisites
- **Node.js** `v18+` (recommended `v20+`)
- **npm** (or **Bun**)
- *(Optional)* **PostgreSQL** database for persistent cloud storage (falls back to local storage mirror when unset)

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd academiq
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables
Copy `.env.example` to `.env` and fill in the values you need:

```bash
cp .env.example .env
```

| Variable | Required | Description |
| :--- | :---: | :--- |
| `JWT_SECRET` | Prod | Strong random secret (32+ bytes) for signing access tokens |
| `DATA_ENCRYPTION_KEY` | Recommended | 32-byte key enabling AES-256-GCM encryption at rest |
| `TEACHER_SIGNUP_PASSCODE` | Yes (Signup) | Official passcode required for new faculty/school registration |
| `APP_URL` / `VITE_APP_URL` | Optional | Canonical public HTTPS URL |
| `ALLOWED_ORIGINS` | Prod | Comma-separated trusted CORS origins |
| `SUPER_ADMIN_EMAIL` | Optional | Platform super-admin account email override |
| `SQL_HOST` / `SQL_USER` / `SQL_PASSWORD` / `SQL_DB_NAME` | Optional | PostgreSQL connection (use a least-privilege DML-only role) |
| `SQL_SSL` | Prod DB | Set to `true` to enforce TLS on PostgreSQL connections |
| `GEMINI_API_KEY` | Optional | Enables AI-powered question generation features |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Optional | Enables live SMTP email delivery |

> **Never commit `.env` or secret keys to Git.**

### 4. Start the development server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 5. Build, lint, and run in production
```bash
npm run lint    # TypeScript type-check (tsc --noEmit)
npm run build   # Build Vite frontend + esbuild Node server -> dist/
npm start       # Run production server (node dist/server.cjs)
```

---

## Live Demo & Institution Passcode

- **Just exploring?** Click **Teacher**, **Student**, or **Parent Demo** on the welcome notice or login page — no passcode required.
- **Onboarding a real school or coaching institute?** An **Institution Passcode** is required for faculty registration. Request one by emailing **[alokkumar02012@gmail.com](mailto:alokkumar02012@gmail.com?subject=Request%20for%20Official%20Institution%20Passcode%20%E2%80%94%20Academiq%20Access)**.

---

## Documentation & Policies

- [Privacy Policy](PRIVACY_POLICY.md) *(Live in-app page: [`/privacy-policy`](https://ais-pre-ttisyaukc7ozkiwa2gtkra-40782943949.asia-southeast1.run.app/privacy-policy))*
- [Terms of Service](TERMS_OF_SERVICE.md)
- [Security Policy](SECURITY.md)
- [Contributing Guidelines](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [License](LICENSE)

---

<div align="center">

Built by **Alok** · For details & passcode requests: [alokkumar02012@gmail.com](mailto:alokkumar02012@gmail.com)

</div>
