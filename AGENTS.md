<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

For this repository:
- Use the App Router under `app/` (`app/layout.tsx`, `app/page.tsx`); do not introduce `pages/`-router patterns unless explicitly requested.
- Run local dev with `npm run dev` (configured as `next dev -p 8080` in `package.json`), so default local URL is `http://localhost:8080`.
- Styling uses Tailwind CSS v4 via `@import "tailwindcss"` in `app/globals.css` and `@tailwindcss/postcss` in `postcss.config.mjs`.
- Prefer the configured TS path alias `@/*` from `tsconfig.json` for internal imports when adding new modules.
- Keep lint compatibility with `eslint.config.mjs` (`eslint-config-next/core-web-vitals` + `eslint-config-next/typescript`) and existing ignore set.
<!-- END:nextjs-agent-rules -->
