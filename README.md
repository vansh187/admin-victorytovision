# Victory to Vision — Admin CRM (frontend)

React 19 + TypeScript + Vite. Screens run on local mock data until each API is ready.

```bash
npm install
cp .env.example .env   # already done once
npm run dev            # http://localhost:5173
npm run build          # typecheck + production build
```

**Mock mode** (`VITE_USE_MOCKS=true`): any valid email/employee ID logs in. Use the password `wrong` to see the error state.

## Connecting the real APIs

1. Set `VITE_USE_MOCKS=false` and `VITE_API_PROXY_TARGET` to your backend (e.g. `http://localhost:8080`). The dev server proxies `/api/*` to it, so no CORS setup is needed locally.
2. Paths live in `src/api/endpoints.ts`. Request/response shapes live in `src/types/`. Change these to match the backend contract.
3. Each screen calls a service in `src/services/`, never `fetch` directly. One service method = one endpoint.
4. `src/api/client.ts` handles the base URL, the `Authorization: Bearer` header, timeout, cancellation, `{ data: ... }` unwrapping and error normalization. On any 401 it signs the user out.

Expected auth contract (adjust in `auth.service.ts` if it differs):

| Endpoint | Body | Returns |
|---|---|---|
| `POST /auth/login` | `{ identifier, password }` | `{ token, user }` |
| `POST /auth/signup` | `{ fullName, email, phone, employeeId, password }` | `{ token, user }` |
| `GET /auth/me` | — | `user` |

Validation errors as `{ message, errors: { field: "msg" } }` are shown under the matching form fields.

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
