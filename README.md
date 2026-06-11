# Project 78 - Frontend Dashboard

A Next.js-based dashboard application with role-based access control, device management, and real-time telemetry viewing. Built with Next.js 14, TypeScript, Tailwind CSS, and React.

## 📋 Quick Navigation

- [Quick Start](#quick-start)
- [Installation](#installation)
- [Running the Application](#running-the-application)
- [Project Structure](#project-structure)
- [Configuration](#configuration)
- [Key Features](#key-features)
- [Important Files](#important-files)
- [Production Setup](#production-setup)
- [Troubleshooting](#troubleshooting)

---

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Open in browser
# http://localhost:8030
```

---

## 📦 Installation

### Prerequisites

- **Node.js**: v24+ (https://nodejs.org/)
- **npm**: Latest version
- **Backend API**: Must be running on `http://localhost:3000`

### Step 1: Install Dependencies

```bash
npm install
npm install ws
```

This installs all required packages defined in `package.json`:

**Key Dependencies:**
- `next` - Next.js framework
- `react` - React library
- `typescript` - TypeScript support
- `tailwindcss` - Utility-first CSS framework
- `postcss` - CSS processing

**Dev Dependencies:**
- `eslint` - Code linting
- `eslint-config-next` - Next.js ESLint rules

### Step 2: Verify Backend is Running

The frontend depends on the backend API being available:

```bash
# Backend should be running on http://host.docker.internal:3000
# Test: curl http://host.docker.internal:3000/api-docs
```

If backend is not running, you'll get connection errors when trying to login or fetch data.

---

## ▶️ Running the Application

### Development Mode

```bash
npm run dev
```

- Starts Next.js dev server on `http://<IP_OF_SERVER>:8030`
- Hot-reload enabled (changes reflect automatically)
- Source maps enabled for debugging
- TypeScript type checking enabled

### Production Build

```bash
# Build for production
npm run build

# Start production server
npm start
```

- Optimized build output in `.next/`
- Better performance than development mode
- No hot-reload

### Available Scripts

```bash
npm run dev        # Start development server
npm run build      # Build for production
npm start          # Start production server
npm run lint       # Run ESLint checks
npm run lint:fix   # Fix ESLint issues automatically
```

---

## 📁 Project Structure
This project uses the Next.js App Router (app/) and a fairly small, intent-driven layout. Below is a more detailed, annotated view of the important directories and files so you can quickly find where to make changes.

```
frontend/
├── app/                              # Next.js App Router (pages, layouts, and route handlers)
│   ├── layout.tsx                   # Root layout — wraps every page (global providers, header, sidebar)
│   ├── page.tsx                     # Home page (device listing)
│   ├── globals.css                  # Global Tailwind + CSS variables
│   ├── auth/                        # Authentication pages (login, register, account, etc.)
│   │   └── ...                       # e.g. login/page.tsx, register/page.tsx
│   ├── admin/                       # Admin-only pages (role restricted)
│   ├── developer/                   # Developer role pages
│   ├── devices/                     # Device list, create, delete, detail, live view
│   ├── measurements/                # Measurement listing pages
│   └── hooks/                       # Client hooks (useSessionUser, useDeviceLive, ...)
│       ├── useSessionUser.ts
│       └── useDeviceLive.ts
│
├── components/                       # Reusable UI components
│   ├── SideMenu.tsx                 # Navigation sidebar (shows/hides items by role)
│   ├── LoadingSpinner.tsx           # Loading indicator
│   └── auth/AuthForm.tsx            # Login/Register form used by auth pages
│
├── lib/                             # Utilities, API wrappers, auth helpers
│   ├── auth.ts                      # Authentication helpers: session handling, permission checks
│   └── apiRoutes.ts                 # Centralized API endpoints (currently hardcoded; consider env config)
│
├── public/                          # Static assets (images, icons, svg files)
├── package.json                     # Dependencies & scripts
├── tsconfig.json                    # TypeScript configuration (includes path alias "@/*")
├── next.config.ts                   # Next.js configuration and customizations
├── postcss.config.mjs               # PostCSS/Tailwind configuration
├── eslint.config.mjs                # ESLint configuration
└── README.md                        # This file
```

Directory responsibilities (quick reference):
- `app/` - All route and UI code that maps to URLs. Use the App Router conventions (layout.tsx, page.tsx). Keep server and client components as appropriate.
- `components/` - Small, reusable UI building blocks used by many pages.
- `lib/` - Non-UI logic: API wrappers, auth utilities, constants (API routes). This is where API base URLs and auth/session helpers live.
- `public/` - Public static assets served at `/`.
- `hooks/` (inside `app/`) - React hooks to encapsulate session, websockets, or telemetry logic.

If you add new features, prefer the TS path alias `@/*` for imports (configured in `tsconfig.json`).

---

## 🔧 Configuration

This section explains what configuration the frontend expects and how to provide it. There are two places configuration typically lives:

- Environment variables (.env.local for local development)
- The `lib/apiRoutes.ts` helper (currently a small central place for route strings)

### Recommended environment variables (.env.local)

Create a `.env.local` file in the project root (this file is ignored by git). Put only client-safe values (prefixed with NEXT_PUBLIC_). Example minimal file:

```env
# Base URL the frontend uses to call the backend REST API
NEXT_PUBLIC_API_BASE_URL=http://host.docker.internal:3000/api/v1

# WebSocket URL used for live device telemetry (if used)
NEXT_PUBLIC_WS_URL=ws://host.docker.internal:3000

# (Optional: this is currently unused) If you split API host and path
NEXT_PUBLIC_BACKEND_HOST=http://host.docker.internal:3000
```

Notes:
- Variables that need to be available in the browser must be prefixed with NEXT_PUBLIC_.
- After editing `.env.local` you must restart the dev server (`npm run dev`) to pick up changes.

### API base URL handling

Currently `lib/apiRoutes.ts` contains the API base URL near the top and may be hardcoded. You have two options:

1. Simple: leave `lib/apiRoutes.ts` as-is and ensure the URL there points to your backend (use `http://host.docker.internal:3000/api/v1` for local development).
2. Preferable: update `lib/apiRoutes.ts` to read from `process.env.NEXT_PUBLIC_API_BASE_URL` so the base URL becomes configurable without editing code.

Example (in `lib/apiRoutes.ts`):

```typescript
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://host.docker.internal:3000/api/v1";
```

### TypeScript & Path alias

**File:** `tsconfig.json` contains the `@/*` path alias. Use `import x from "@/lib/auth"` for internal imports.

### Tailwind CSS

Global styles live in `app/globals.css` and Tailwind is wired through `postcss.config.mjs`. If Tailwind classes are not applied, check `app/globals.css` contains the Tailwind import and restart the dev server.

---

## 🎯 Key Features

### Authentication System
- ✅ Email/password login
- ✅ User registration
- ✅ Session persistence (localStorage)
- ✅ Session cookie handling (backend)

### Role-Based Access Control (RBAC)
```
Roles:
├── admin        → Admin panel, user management
├── developer    → Developer panel, device creation
└── user         → View devices only
```

### Pages & Access Control

| Page | Route | Role Required |
|------|-------|---------------|
| Login | `/auth/login` | None |
| Register | `/auth/register` | None |
| Home | `/` | Authenticated |
| Account | `/auth/account` | Authenticated |
| Admin Panel | `/admin` | Admin |
| Developer Panel | `/developer` | Developer |
| Device Detail | `/device/:id` | Authenticated |

---

## 📍 Important Files & Where to Change Things

Below are the most important files you will likely change while developing features or adapting the frontend to a different backend.

1. `lib/apiRoutes.ts` — central place for API endpoints
   - Contains the base API URL and helper route strings. Update this file if backend endpoints or URL paths change.
   - Recommended: read the base URL from `process.env.NEXT_PUBLIC_API_BASE_URL` so you can switch targets without editing source files.

2. `lib/auth.ts` — authentication & authorization helpers
   - Implements `loginUser()`, `registerUser()`, `getCurrentUser()` and helper checks such as `hasPermission()`, `isAdmin()`, `isDeveloper()`.
   - Session persistence is implemented here (localStorage key `demo-auth-session`). If you need different storage (cookies, secure storage), update this file.

3. `components/SideMenu.tsx` — navigation menu
   - Renders sidebar links and hides/shows menu items based on user role.

4. `app/layout.tsx` — root layout and global providers
   - Wraps every page; good place to add global context providers, error boundaries, or the top-level navigation.

5. `app/globals.css` and `postcss.config.mjs` — global styling and Tailwind
   - `globals.css` should include the Tailwind import and any CSS variables used across the app.

6. `app/hooks/*.ts` — client hooks
   - `useSessionUser.ts` drives session awareness for UI access control. `useDeviceLive.ts` handles live device telemetry.

7. `app/devices/*`, `app/groups/*`, `app/admin/*` — feature routes
   - Each folder maps to a URL route and contains `page.tsx` and potentially nested routes (e.g., `/devices/[id]/live`). Keep feature-specific logic in these folders.

8. `tsconfig.json` — path aliases and types
   - Defines `@/*` path alias used across the project. Update only if you restructure the repo.

9. `next.config.ts` — Next.js runtime configuration
   - Change runtime and build-related options; caution when modifying because it affects the build pipeline.

10. `package.json` — scripts and dependencies
   - Add scripts or dependencies here when adding tools or build-time integrations.

If you're unsure where to change behavior, search for the symbol (for example `getCurrentUser` or `API_BASE_URL`) and trace imports back to the file in `lib/` or a feature folder.

---

## 🚀 Production Setup

### Before Deploying

1. Copy the contents of `.env.example` to `.env.local` and update the URLs to point to your production backend API and WebSocket server.'

2. Build and start the production server:

```bash
npm run build
npm start
```

That's it — keeping `NEXT_PUBLIC_API_BASE_URL` in `.env.local` (or defined in your host's environment variables) avoids hardcoding URLs in source.

### Deployment Options

**Vercel**
```bash
npm install -g vercel
vercel
```

**Docker**
```dockerfile
FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

**Traditional Server**
```bash
npm run build
npm start
```

---

## 🐛 Troubleshooting

### Build Errors

**Error: `Cannot find module '@/...'`**
- Check `tsconfig.json` path alias
- Run `npm install` again
- Clear `.next` folder: `rm -rf .next && npm run build`

**Error: `Tailwind classes not applying`**
- Restart dev server
- Check `globals.css` has `@import "tailwindcss"`

### Runtime Errors

**Error: `Session is undefined`**
- Check localStorage hasn't been cleared
- Clear browser cache: DevTools → Application → Clear storage

**Error: `401 Unauthorized on /auth/user/me`**
- Backend not running on `http://localhost:3000`
- Session cookie not being sent
- Check DevTools → Network tab for Cookie header

### Port Already in Use

```bash
# Kill process on port 8030
lsof -ti:8030 | xargs kill -9

# Windows
taskkill /PID <PID> /F
```

---

## 📚 File Reference Guide

| Task | File(s) |
|------|---------|
| Login logic | `lib/auth.ts`, `components/auth/AuthForm.tsx` |
| Authorization checks | `lib/auth.ts` (hasPermission, isAdmin, etc.) |
| API endpoints | `lib/apiRoutes.ts` |
| Navigation menu | `components/SideMenu.tsx` |
| Session management | `hooks/useSessionUser.ts` |
| Global styles | `globals.css` |

---

## 📝 Development Tips

### Adding a New Page

1. Create folder in `app/` directory
2. Add `page.tsx` file
3. Import `useSessionUser` hook
4. Add link in `SideMenu.tsx`

### Adding a New API Call

1. Add route to `lib/apiRoutes.ts`
   (2. Create function in `lib/auth.ts`)
3. Use in component

---

## 🔐 Security Notes

- ✅ Session stored in localStorage (client-side caching)
- ✅ Session cookie auto-sent with requests
- ✅ Backend validates permissions on every request
- ✅ Passwords hashed on backend with bcrypt
- ✅ CORS enabled only for backend domain

---

## 📄 Related Documentation

- [Next.js Documentation](https://nextjs.org/docs)
- [React Documentation](https://react.dev)
- [Tailwind CSS](https://tailwindcss.com/docs)
- Backend README: `../backend/README.md`

---

## 📞 Support

For issues:
1. Check **Troubleshooting** section
2. Verify backend is running: `http://host.docker.internal:3000`
3. Check browser console: DevTools → Console
4. Check network requests: DevTools → Network tab

---

**Last Updated**: May 24, 2026  
**Frontend Port**: 8030  
**Backend Port**: 8080  
**Node Version**: v24+
