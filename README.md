# Kinetic Cut — Frontend

Kinetic Cut is a voice-first fitness and calorie-deficit tracker built as a React Progressive Web App (PWA). It connects to a separate FastAPI backend for authentication, goal calculations, AI-powered food and activity parsing, and log storage.

The frontend is designed for mobile and desktop browsers and can be installed on supported iPhone, Android, and desktop devices. It includes separate review-before-saving loggers as well as an optional combined smart logger.

> **Scope:** This repository contains the frontend only. It does not contain the FastAPI application, database, or AI services. Backend availability and configuration are required for account, goal, dashboard, and AI features.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Application routes](#application-routes)
- [Dashboard and calculations](#dashboard-and-calculations)
- [Goals](#goals)
- [Logging food and activity](#logging-food-and-activity)
- [Offline behavior](#offline-behavior)
- [Authentication and security](#authentication-and-security)
- [Backend API integration](#backend-api-integration)
- [PWA installation](#pwa-installation)
- [Design and accessibility](#design-and-accessibility)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)

## Features

- **Account access:** registration, login, logout, access-token refresh, and session restoration.
- **Goal setup and editing:** weight and body-fat goals, body measurements, activity level, automatic or manual maintenance, preset or custom pace, and start date.
- **Dashboard:** date selection, cumulative deficit, total deficit required, remaining deficit, daily deficit or surplus, calories eaten, activity calories burned, and daily macro totals.
- **Meal and activity entries:** view and delete entries for the selected date; meal entries display their protein, carbohydrate, fat, and calorie values.
- **Separate meal and activity logging:** record voice or enter text, review and edit the AI estimate, then explicitly confirm it.
- **Combined smart logging:** describe food and movement in one voice recording or text message. The backend detects and saves both in one request.
- **History:** paginate and expand previous daily logs.
- **Offline drafts:** save text or voice captures on the device and process them later, subject to the rules below.
- **PWA:** installable manifest, icons, service worker, and cached application assets.
- **Navigation:** a floating logo button opens a left-side drawer for the dashboard, goals, logging, history, and logout.
- **Responsive design:** mobile bottom dock, desktop navigation, glass surfaces, animated lime lighting, and reduced-motion support.

## Technology

| Area | Implementation |
| --- | --- |
| UI | React 18, JavaScript, React Router, Lucide icons |
| Build and development | Vite |
| Styling | Tailwind CSS, custom CSS, locally hosted Poppins fonts |
| PWA | `vite-plugin-pwa` and Workbox |
| HTTP | Browser `fetch`, with bearer-token and refresh handling |
| Voice | Browser `MediaRecorder` and microphone APIs |
| Offline drafts | IndexedDB |
| Tests | Node.js test runner and Playwright/Chromium smoke tests |

## Getting started

### Requirements

- **Node.js 20 or later** and npm.
- A compatible FastAPI backend. The frontend defaults to the deployed backend listed below.
- A modern browser. Microphone access and service workers require HTTPS or a trusted local origin such as `localhost`.

### Install and run

From the frontend project directory:

```bash
npm install
cp .env.example .env
npm run dev
```

On Windows, create `.env` from `.env.example` using your preferred shell or editor. Vite normally serves the development app at `http://localhost:5173`; use the URL printed in the terminal.

To use a different backend, edit `.env` before starting Vite:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
```

Use a backend URL reachable **from the browser**. For example, `127.0.0.1` on a physical phone refers to the phone, not your development computer. If you access a remotely hosted frontend, configure a reachable HTTPS backend and allow the frontend origin in its CORS settings.

### Build and preview

```bash
npm run build
npm run preview
```

The production build is written to `dist/`. Vite normally serves the preview at `http://localhost:4173`. The production build is the appropriate version to use when checking the generated manifest and service worker; the development server does not represent the full installed PWA behavior.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api/v1` | Browser-facing API base URL. Leave unset to use the same-origin proxy. |

The historical default `https://kinetic-cut-backend-fastapi.vercel.app/api/v1` is also routed through `/api/v1` for compatibility with existing Vercel environment settings; this requires the included proxy (or an equivalent reverse proxy). Other explicit backend URLs are used as configured.

Vite embeds `VITE_` variables into client-side assets at build time. **They are public configuration, not secrets.** Do not put API keys, database credentials, signing keys, or other secrets in frontend environment variables. Restart the development server after changing `.env`, and rebuild for production changes.

## Application routes

| Route | Purpose |
| --- | --- |
| `/` | Public marketing page. A user with a locally stored access token is directed to the dashboard. |
| `/login` | Sign in. |
| `/register` | Create an account and continue to goal setup. |
| `/onboarding` | Create an initial goal and review backend-calculated results. |
| `/dashboard` | Selected-day metrics, goals, meals, and activities. Supports `?date=YYYY-MM-DD`. |
| `/settings` | Goal editor. The same editor is also available on the dashboard. |
| `/history` | Paginated daily log history. |
| `/log` | Separate meal/activity capture and editable review. Supports `?date=YYYY-MM-DD` and `?kind=activity`. |
| `/smart-log` | Combined food-and-activity auto-log. Supports `?date=YYYY-MM-DD` and local smart-draft links. |

Protected views require a valid session. If no active goal exists, the dashboard/login flow directs the user to onboarding. A host serving the production build must route direct requests for these paths to `index.html`; otherwise refreshing a route can return a server-side 404.

## Dashboard and calculations

The dashboard requests the selected date from the backend. Its main displays use the backend response rather than calculating fitness goals in the browser:

| Display | Backend field |
| --- | --- |
| Total deficit required to reach the goal | `total_deficit_kcal` (or the active goal's equivalent) |
| Deficit or surplus so far | `cumulative_deficit` |
| Deficit remaining | `remaining_deficit_to_goal` |
| Selected-day deficit or surplus | `day_deficit` |
| Calories eaten | `total_calories` |
| Activity calories burned | `total_calories_burned` |
| Protein, carbohydrates, fat, and percentages | `macros` |

Cumulative deficit is presented **as of the selected date**, following the backend's dashboard semantics. A negative energy balance result from the backend is labeled as a surplus and displayed as a positive magnitude; a missing daily balance is displayed as unavailable rather than invented. Macro percentages are supplied by the backend and represent the share of calories from the logged protein, carbohydrates, and fat.

Meal rows show the entry's own calories and macro totals. Activity rows show estimated calories burned and available activity details. Deleting an entry reloads the dashboard data from the backend.

> Activity calories can overlap with an activity-adjusted maintenance estimate. When workouts are logged separately, consider a sedentary baseline to avoid double-counting. Nutrition and activity values are estimates, not medical advice.

## Goals

### Initial setup

Onboarding supports:

- Gender, age, height in centimeters or feet/inches, and current weight.
- A target weight or current and target body-fat percentages.
- Activity level and pace.
- Automatically calculated maintenance or a manual maintenance value.
- A preset pace or a custom daily deficit or calorie target.
- A start date.

The backend validates the request, performs the goal calculations, and returns values such as BMR, maintenance/TDEE, daily calorie target, estimated days, and an AI summary.

### Editing an active goal

The dashboard and `/settings` provide an editor for current weight, target weight, current and target body-fat percentages, body measurements, activity level, maintenance, pace, custom targets, and start date. Current body-fat percentage is optional for a weight goal. When an existing goal contains both weight and body-fat targets, the editor can preserve both.

**Saving is not an in-place update.** The documented API creates a new active goal and deactivates the previous goal. The app asks for confirmation before submitting. Existing logs remain, but changing goal settings or the start date can change how progress is calculated. The backend remains authoritative and may apply its own validation and safety rules.

Older device-only target overrides, if present, are shown as an unsaved draft until the user explicitly saves a new account goal. If the outcome of a save request is unknown, check the active goal before retrying.

## Logging food and activity

### Combined smart log

The floating microphone button opens `/smart-log`:

1. Select a date and record one voice message or enter one text message covering food and/or activity.
2. Confirm that the entry should be sent.
3. The backend parses **and saves** detected meals and activities in the same request.
4. The app displays a receipt with the detected items. Entries can be deleted from the dashboard if necessary.

Smart logging **does not offer an editable preview before the backend saves**. Use the separate logger when review is important. Smart-log text accepts 2–4,000 characters.

### Separate meal or activity log

1. Choose **Meal** or **Activity**, a date, and **Voice** or **Text**.
2. Record or describe the entry.
3. The backend returns a preview without saving the entry.
4. Review and edit the parsed items and totals.
5. Select **Confirm & log** to save.

Separate text parsing accepts 2–2,000 characters. Activity review supports name, duration, steps, intensity, and estimated calories burned. Meal review supports name, quantity, calories, protein, carbohydrates, and fat.

The app uses `MediaRecorder`, preferring `audio/webm` and then `audio/mp4` when supported by the browser. Microphone permission is required. The client rejects recordings larger than **4.5 MiB** as a deployment-oriented precaution; the hosting provider's total request limit and multipart overhead can still impose a lower effective limit. If recording is unsupported or permission is denied, use text instead.

### Duplicate protection

A network failure after a save request does not prove that the backend failed to save. When the outcome is uncertain, the app warns the user to check the selected day's dashboard before retrying. The backend does not expose an idempotency mechanism in this frontend, so users should avoid repeatedly submitting an uncertain request.

## Offline behavior

After signing in and opening the production PWA online, the app caches its assets and account-scoped copies of the active goal, viewed dashboard dates, and history pages. It gradually downloads older history and dated dashboards while open and online. Only data successfully downloaded before going offline is available; allow time for history to finish. Cached data is marked as such and may be stale. Goal editing requires a connection.

- Offline smart food-and-activity text or voice entries are stored on the device and automatically submitted when the app is open, online, and signed in.
- Separate meal and activity captures are prepared for review after reconnecting; they are not logged until confirmed. Confirmed entries and deletions made offline are queued for automatic submission.
- Queued changes are not included in server totals until synced. A connection loss or server error after sending a write can leave its outcome uncertain; check the dashboard for that date before manually retrying. There is no guaranteed duplicate-free retry without backend idempotency support.
- The local sign-in and snapshots remain available offline. If the server rejects a session refresh, sign in again to resume sync. Refresh-cookie behavior depends on backend and browser settings.

Processing requires the app to be open or foregrounded, connectivity, and a valid session; iOS background syncing is not guaranteed. Browser storage can be unavailable, evicted, or cleared. Logging out removes the active account association but does not necessarily erase stored data; clearing site data removes local queues and cached assets.

## Authentication and security

- The frontend stores the access token in memory and in browser `localStorage` under `kc_token`.
- Protected requests send `Authorization: Bearer <token>` and use `credentials: "include"`.
- On a protected `401`, the fetch wrapper attempts `POST /auth/refresh`, updates the access token, and retries the request. Concurrent refresh attempts share a promise.
- If refresh is rejected as unauthorized or forbidden, cached data and queued entries remain available; the user must sign in again to resume syncing. A connectivity failure is not treated as an invalid session.
- Logout calls the backend logout endpoint and clears the local token and owner association.

The refresh token is expected to be in a backend-managed HttpOnly cookie. By default the browser uses the same-origin `/api/v1` proxy, configured in Vite and `vercel.json`, so the cookie can be first-party. Existing users must sign in once after moving from the previous cross-site setup. The server still controls cookie expiration and revocation. A separate-origin deployment needs correctly configured CORS and cookie attributes. Cross-site cookie restrictions—particularly on mobile browsers—can still prevent refresh. If the backend uses `SameSite=Lax`, a truly cross-site frontend generally cannot rely on that cookie being sent with cross-site fetch requests; coordinate deployment and cookie settings with the backend operator.

**Security considerations:** `localStorage` and IndexedDB are accessible to JavaScript running on the same origin and are not encrypted storage. Protect the site against cross-site scripting, serve over HTTPS, restrict backend CORS origins, and apply appropriate production security headers. Never put secrets in the frontend build. Users of shared devices should understand that local drafts can remain after logout.

## Backend API integration

All paths below are relative to `VITE_API_BASE_URL`. Protected calls use the authentication behavior above. API contract and calculations are owned by the backend.

| Method | Path | Frontend use |
| --- | --- | --- |
| `POST` | `/auth/register` | Register and receive an access token. |
| `POST` | `/auth/login` | Sign in. |
| `POST` | `/auth/refresh` | Refresh an access token using the backend cookie. |
| `POST` | `/auth/logout` | Log out and clear the backend cookie. |
| `GET` | `/auth/me` | Obtain account information when needed for local draft association. |
| `POST` | `/goals` | Create an initial or replacement active goal. |
| `GET` | `/goals/active` | Load the active goal. |
| `GET` | `/dashboard?date=YYYY-MM-DD` | Load selected-day dashboard metrics and entries. |
| `GET` | `/logs/history?page=1&limit=20` | Load paginated history. |
| `POST` | `/logs/parse-text` | Preview a meal from JSON `{ "text": "..." }`. |
| `POST` | `/logs/parse-voice` | Preview a meal from multipart field `file`. |
| `POST` | `/logs/confirm` | Save a reviewed meal. |
| `DELETE` | `/logs/{date}/entries/{entry_id}` | Delete a meal entry. |
| `POST` | `/logs/activity/parse-text` | Preview activity from JSON text. |
| `POST` | `/logs/activity/parse-voice` | Preview activity from multipart field `file`. |
| `POST` | `/logs/activity/confirm` | Save reviewed activity. |
| `DELETE` | `/logs/{date}/activities/{activity_id}` | Delete an activity entry. |
| `POST` | `/logs/smart/text` | Parse and immediately save food and/or activity from JSON text and date. |
| `POST` | `/logs/smart/voice` | Parse and immediately save food and/or activity from multipart `file` and optional `date`. |

The backend's `GET /health` can be checked separately, but the frontend does not currently use it to drive the displayed status tag. Refer to the backend documentation/OpenAPI schema for exact request validation, response fields, rate limits, and server-side behavior.

## PWA installation

The manifest is generated by `vite-plugin-pwa` with:

- Name: **Kinetic Cut**; short name: **KineticCut**.
- Display mode: `standalone`.
- Theme and background colors: `#000000`.
- 192×192 and 512×512 icons, including a maskable icon.
- An Apple touch icon and iOS web-app meta tags in `index.html`.

Typical installation paths:

- **iPhone/iPad:** open the HTTPS site in Safari, then use **Share → Add to Home Screen**.
- **Android:** use the browser's install prompt or menu option where supported.
- **Desktop:** use the browser's install control where supported.

Installation availability and browser behavior vary by device and browser. iOS does not provide the same install prompt or background capabilities as every Android/desktop browser. Test on the browsers and devices you intend to support.

## Design and accessibility

The interface uses an obsidian/black shell, lime (`#ccff00`) and emerald accents, translucent glass surfaces, and locally hosted Poppins fonts. Animated yellow-green background lighting remains behind interactive content and uses `pointer-events: none`. Motion is disabled or reduced when the operating system requests reduced motion.

The navigation drawer supports keyboard opening, Escape to close, focus containment, and focus return. The mobile dock provides a central combined-log action. Images, layouts, and interactions should still be checked with assistive technology and on physical devices before release.

## Project structure

```text
kinetic/
├── public/
│   ├── fonts/                # Locally hosted Poppins font files
│   ├── athlete.jpg           # Marketing image
│   ├── icon-192.png
│   ├── icon-512.png
│   └── apple-touch-icon.png
├── src/
│   ├── main.jsx              # Routes, screens, UI components, and interactions
│   ├── api.js                # Fetch wrapper, token storage, and refresh handling
│   ├── queue.js              # Account-scoped IndexedDB queue and sync logic
│   ├── metrics.js            # Presentation helpers for calorie/balance states
│   ├── style.css             # Application styles, responsive layout, and motion
│   └── fonts.css             # Local font-face declarations
├── tests/
│   ├── metrics.test.js       # Metric presentation unit tests
│   └── smoke.cjs             # Playwright browser smoke tests
├── .env.example              # Example public API base URL
├── index.html                # Vite entry and PWA/iOS meta tags
├── vite.config.js            # Vite and PWA/Workbox configuration
├── tailwind.config.js
├── postcss.config.js
├── vercel.json               # SPA rewrite for Vercel
├── package.json
└── package-lock.json
```

## Testing

### Unit tests

```bash
npm test
```

### Browser smoke tests

Install the Chromium browser required by Playwright, build the app, and start the production preview:

```bash
npx playwright install chromium
npm run build
npm run preview
```

In a second terminal:

```bash
npm run test:smoke
```

The smoke suite defaults to `http://localhost:4173`. To point it at another preview origin:

```bash
SMOKE_BASE_URL=http://localhost:4173 npm run test:smoke
```

To run the desktop, Android-sized, and iPhone-sized Chromium session checks, start the production preview on port 4174, then run `npm run test:session-devices`. These profiles use Chromium with emulated device settings; they do not test iOS Safari or a physical device.

The browser tests **mock API responses** and do not modify a real account. They cover authentication refresh, mobile/desktop layouts, dashboard values, navigation, voice/text UI, offline drafts, retry safety, goal editing, and selected-date behavior. Chromium device-sized tests are not a substitute for real iOS Safari, Android, microphone, cookie, AI, or backend integration testing.

To inspect dependency advisories:

```bash
npm audit
```

The project requires Node 20 or later; `package.json` also contains a Workbox-related dependency override. Re-run the build, PWA checks, and smoke tests when changing dependencies.

## Deployment

1. Remove any existing `VITE_API_BASE_URL` build variable to use the same-origin proxy. If hosting somewhere other than Vercel, configure an equivalent HTTPS reverse proxy for `/api/v1/*` to the backend, forwarding cookies and `Set-Cookie` headers.
2. Run `npm install` (or `npm ci`) and `npm run build` with Node 20 or later.
3. Publish `dist/` over HTTPS.
4. Configure the API proxy before the SPA fallback to `index.html`. `vercel.json` supplies both rewrites for Vercel.
5. Allow the exact frontend origin on the backend, including credentials where needed. Configure the refresh cookie and backend HTTPS settings for the deployment's site/origin relationship.
6. Test registration, login, token refresh, logout, goal creation, both logging flows, installation, microphone permission, and offline behavior on target devices.

Do not expose the Vite development server as a production server. Its `allowedHosts` configuration is intended for the development/preview environment, not as a replacement for production host restrictions.

## Troubleshooting

| Symptom | Checks |
| --- | --- |
| Cannot reach the backend | Confirm `VITE_API_BASE_URL` includes `/api/v1`, is reachable from the user's browser, and was set before the build. Check HTTPS, network access, and backend health. |
| Login works but session refresh fails | Check CORS credentials, exact allowed origin, cookie domain/path, `Secure`/`SameSite` attributes, and browser third-party-cookie restrictions. |
| Microphone does not start | Use HTTPS or localhost, grant microphone permission, and check `MediaRecorder` support. Try text logging if the browser does not support recording. |
| Audio upload is rejected | Record a shorter clip; hosting request limits can include multipart overhead. Check browser MIME support and backend/provider limits. |
| A pending entry does not process | Open the app online, verify the session, inspect the entry's error, and use retry where available. Smart entries sync automatically while the app is open and signed in; uncertain entries require review. |
| A save reports an unknown outcome | Check the selected day's dashboard or active goal before retrying to avoid duplicate entries or goals. |
| Refreshing a route returns 404 | Configure the static host's SPA fallback to `index.html`. |
| An install option is missing | Use a supported browser over HTTPS, check the generated manifest/service worker, and follow the platform's installation procedure. |
| Old content remains after deployment | Close and reopen the app or check the browser's service-worker/site-data settings. Clearing site data also removes local drafts. |

## Known limitations

- The frontend depends on the backend for AI processing, validation, account data, and authoritative calculations.
- Smart logging saves immediately; it is not an editable-preview flow.
- Offline drafts are device-local and are not a substitute for a server backup or guaranteed background synchronization.
- Network errors after writes can leave the outcome uncertain; there is no frontend-supported idempotency key for safely retrying all writes.
- Cross-site refresh cookies and microphone recording vary by browser, deployment, and device.
- The included smoke tests use mocked backend responses and cannot guarantee error-free behavior on every device or live service.
