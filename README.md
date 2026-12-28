# Victory to Vision — Admin CRM (frontend)

React 19 + TypeScript + Vite. Screens run on local mock data until each API is ready.

```bash
npm install
cp .env.example .env   # already done once
npm run dev            # http://localhost:5173
npm run build          # typecheck + production build
```

Backend: https://victorytovisionbackend.onrender.com/docs. In dev, `/api/*` is proxied there by Vite.

## API integration status

| Area | Endpoints | Status |
|---|---|---|
| Admin auth | `POST /admin/auth/signup`, `POST /admin/auth/login`, `GET /admin/auth/me`, `POST /admin/auth/logout` | **Live** |
| Dashboard | **Live:** Total Customers and Pending KYC from `GET /admin/customers/stats`, the branch filter from `GET /admin/branches`, and the KYC Work Queue card from `GET /admin/kyc/queue`. Other KPIs and charts have no endpoints yet | Live parts are on; the rest is mock data (`VITE_MOCK_DASHBOARD=true`), marked “Sample data” |
| Customers (list, stats, branches) | `GET /admin/customers` (`search, status, kyc_status, branch_id, sort, limit, offset ≤ 10,000`), `GET /admin/customers/stats`, `GET /admin/branches`. Handles INVALID_SEARCH, VALIDATION_FAILED (resets that filter), 503 + Retry-After (auto retry), 504/500 (manual retry), 403 ACCOUNT_SUSPENDED/CLOSED (sign out). Searches are audit-logged, so there is no prefetch and no CSV export | **Live** (`VITE_MOCK_CUSTOMERS=false`; `true` switches to sample data in the same shape) |
| Customer profile and documents | `GET /admin/customers/{id}`, `GET /admin/customers/{customer}/documents`, `GET …/documents/{document_id}` (files fetched with the token and shown from memory, never cached; only JPEG, PNG and PDF are shown). Documents tab only for KYC_REVIEWER, TEAM_LEADER, ADMIN | **Live** |
| KYC Work Queue and review | `GET /admin/kyc/queue`, `GET /admin/kyc/applications/{id}`, `PATCH /admin/kyc/applications/{id}/status`, `GET /admin/kyc/applications/{id}/documents/{doc}` | **Live** (`VITE_MOCK_KYC_QUEUE=false`) |
| Loan Applications | No admin loan-applications list endpoint yet, so the screen reads `GET /admin/customers` 100 at a time and lists each customer's latest application (customers without one are left out). Search by application number, name, mobile or customer ID | **Live**, via customer search. A `GET /admin/loan-applications` endpoint would give true totals and status filters |
| Staff approvals | `GET /admin/staff`, `POST /admin/staff/{id}/approve|reject` | Paths added in `endpoints.ts`, screen not built yet |

How the auth flow works:
- **Signup** creates a `PENDING_APPROVAL` account and returns **no token**. The user sees “Request submitted” and can log in only after an ADMIN approves them.
- **Login** stores `token` + `expires_at`. The app signs out automatically when the token expires, on any 401, and when `/me` returns 403 (suspended/closed).
- **Errors**: the backend envelope `{ error: { code, message, details[] } }` is parsed in `src/api/client.ts`. `details[].field` messages are shown under the matching input (snake_case → form field mapping in `services/auth.mapper.ts`), and regex-pattern messages are replaced with friendly copy.
- Login 403 (pending/rejected/suspended) and 423 (locked) show the server's message as a warning.

To go live with a new domain: add its service method, then set its `VITE_MOCK_*` flag to `false`.

### Production deployment: CORS

The backend currently sends **no CORS headers** (`OPTIONS` preflight returns 405), so browsers on another origin cannot call it. Either:
1. **Backend**: add FastAPI `CORSMiddleware` allowing the admin portal's domain (methods GET/POST/PUT/PATCH/DELETE/OPTIONS, headers `Authorization, Content-Type`), then set `VITE_API_BASE_URL=https://victorytovisionbackend.onrender.com/api/v1`; or
2. **Frontend host**: rewrite `/api/*` → `https://victorytovisionbackend.onrender.com/api/*` (Vercel/Netlify/Nginx) and keep `VITE_API_BASE_URL=/api/v1`.

Render's free tier sleeps when idle. The login page pings `/health` on load to start waking it, and shows a “waking up the server” hint if a request takes more than 4s.

## Error handling

- **Root boundary** (`App.tsx`) is the last resort if something escapes the router.
- **Route boundary** (`RouteErrorPage`) handles 404s and failed chunk loads after a deploy ("new version, reload").
- **Page boundary** (`AppLayout`): a crashing page keeps the sidebar and topbar usable, and resets on navigation.
- **Widget boundary** (`WidgetBoundary`): each dashboard card fails on its own.
- **API errors** render inline in each widget with a Retry button. 5xx, network errors and timeouts are retried automatically; 4xx are not.
- Global `error` / `unhandledrejection` handlers report through `src/lib/reportError.ts` (plug Sentry in there).

## Loading performance

- Each route is a separate chunk. The current page's chunk starts downloading at boot. Sidebar links preload on hover, and the login page preloads the dashboard while the user types.
- The session is restored from storage synchronously, so a refresh shows the dashboard with no auth spinner. `/me` revalidates in the background.
- Dashboard data is prefetched as soon as login succeeds. It is cached for 60s, and previous data stays on screen while filters change, so there are no skeleton flashes.
- Charts are hand-written SVG, with no charting library. Skeletons match the final layout, so nothing shifts.

## Structure

```
src/
  api/          client, errors, session store, endpoints
  services/     one module per backend domain (mock ↔ real switch)
  mocks/        local data used while VITE_USE_MOCKS=true
  hooks/        React Query hooks (useDashboard…)
  context/      AuthContext
  components/   ui/, charts/, feedback/ (boundaries, error states, skeletons)
  layouts/      AppLayout (sidebar + topbar), AuthLayout
  pages/        auth/, dashboard/, common/
  routes/       router, guards, nav config, lazy page registry
```
