# The Whole Shebang

Maggie's life command center: one place for work, home, money, content, bills, everything she owns, and the car.
It's a website that also **installs like an app** on a phone or computer.

## What's in it

Life is organized like a set of companies ("areas"), each with its own home page of tools. Tools that aren't built yet show as "Coming soon".

| Area | Live now |
| --- | --- |
| Work | Work to-dos (with payroll, month-end and business-day repeats), My Day |
| Consumer Core | Content ideas & pipeline (with unboxing and using videos pulled in from Brand Gifting, a posted-to checklist and The Archive), a content calendar you plan by dragging ideas onto days, series & long-term projects, creator to-dos, clients & prospects (each with its own dashboard), brand gifting, dream brands, receivables |
| Home & Auto | Chores & home to-dos, grocery list, home projects, inventory with apartment map, pantry expirations, package tracking, returns & warranties, renewals (car registration, license/ID, passport), car maintenance |
| Finance | Accounts payable, subscriptions (keep/cancel), expense management & budget, accounts receivable, credit score, 401(k), savings, savings goals, accounts & logins (never passwords) |
| Health & Wellness | Energy, mood, steps, water, sleep, weight, workouts, supplements & meds, doctor & dental, pantry, recipes, groceries, routines, health to-dos |
| Personal & Leisure | Personal to-dos, goals, Review & Reset (weekly to yearly), routines, journal, someday/maybe, prayer requests, favorite finds, places, trips & packing, wish list, books, movies, shows |

Pages across every area: Home (area tiles; your name opens the Executive Dashboard), Executive Dashboard (collage of everything), My Day (weather, routines, to-dos, check-in, journal), Calendar, Operations (routines from daily to yearly), Routines, Inbox (everything from the + quick-add button), People (directory, birthdays, gift ideas), Notes, Vault, Notifications, System Status, Admin (password change, data download).

v0.4 adds: Insurance Hub, Emergency Info, Symptom Log, vaccines and checkups, lease and rent, apartment search, credit card payoff, net worth, unnecessary spending, wish list price tracking, lending, closet and outfits, gift history, memory book (with journal photos and On This Day), content calendar, growth and posting streaks, brand contacts, rate card, a shareable media kit (`/kit/<private link>`), morning and Sunday texts, and search across everything.

**Texts** need a Twilio account. Add `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM` to the app's Railway variables, then turn texts on at Admin → Text Messages. The app sends them on its own (it checks every 10 minutes).

Weather comes from Open-Meteo (no key). It shows Birmingham, AL unless you set a home city or a trip city on My Day.

To add or rearrange tools, edit `src/lib/registry.ts`. Simple lists live in `src/lib/lists.ts` and number trackers in `src/lib/trackers.ts`.

Design: palette of sage, rose, linen and champagne; Cormorant Garamond headings, DM Sans body, Manrope labels and numbers (self-hosted).

Sign-in: the first visit asks you to create the one account. After that, sign-up turns itself off.

## Put it online with Railway (about 10 minutes)

1. Go to [railway.com](https://railway.com) and sign in with GitHub.
2. **New Project → Deploy from GitHub repo →** pick `the-whole-shebang`.
3. In the same project, click **+ Create → Database → PostgreSQL**.
4. Open the app service → **Variables** and add:
   - `DATABASE_URL` → click "Add reference" and choose the Postgres `DATABASE_URL`
   - `AUTH_SECRET` → any long random string (Railway's "Generate" button works, or `openssl rand -base64 32`)
   - `APP_TIMEZONE` → your time zone, e.g. `America/Chicago`, `America/New_York`, `America/Los_Angeles`
5. App service → **Settings → Networking → Generate Domain**. That's your link.
6. Open the link, create your account, and you're in.

Every time new code lands on `main`, Railway redeploys on its own. Database changes are applied automatically at start-up.

## Install it on your phone / computer

- **iPhone:** open the link in Safari → Share → **Add to Home Screen**.
- **Android:** open in Chrome → ⋮ menu → **Install app**.
- **Mac / Windows:** open in Chrome or Edge → the install icon in the address bar (or ⋮ → Install).

## For developers

Stack: Next.js 15 (App Router, server actions), Prisma + PostgreSQL, Tailwind CSS 4, signed-cookie auth (jose + bcrypt), installable PWA.

```bash
cp .env.example .env      # point DATABASE_URL at a local Postgres
npm install
npx prisma migrate dev    # create tables
npm run dev               # http://localhost:3000
```

- `src/lib/registry.ts` maps every area and tool; nav, area pages and the home screen read from it.
- Each area lives in `src/app/(app)/<area>/` with a `page.tsx` and an `actions.ts`.
- Money is stored in cents; calendar dates are stored at midnight UTC.
- Native app later: the data layer is plain Postgres, so an Expo app can be added on top with an API.

## Content numbers

Every content item has a permanent number (#001), given out by a database trigger when it's added and never reused. Lists sort by it. A gifted package's unboxing gets one when the package is delivered and its using / wearing video when the unboxing is filmed or deleted (`addVideosToFilm` in `src/lib/gift-content.ts`, called after gifts change). Deleting a gifted video she isn't making sets it to `SKIPPED` on the gift (`skipVideo`), so it never comes back by itself.

## Creator analytics

`/growth` shows followers, engagement, link clicks and money made. Numbers come in three ways:

- **Social numbers:** a scheduled Claude task reads Metricool and posts its report (`{headers, rows}`) to the private link from "Turn on daily updates" (`POST /api/analytics/<secret>`). Metricool's field ids are mapped in `src/lib/analytics.ts`. The app stores only a hash of the link's secret.
- **ShopMy, LTK, Amazon, Walmart, Linktree:** upload a downloaded CSV or type in the month (`src/lib/creator-earnings.ts`). Uploading the same days again replaces them.
- **ShopMy weekly emails:** read from connected Gmail accounts during the mail sync (`src/lib/connect/shopmy.ts`, up to a year back). `weekRows()` combines them with uploaded and typed-in numbers so nothing counts twice.
- **ShopMy codes, Spotlights and gifts** (`/shopmy`, `src/lib/shopmy.ts`): the same emails list Spotlights and codes, and ShopMy sends separate ones when a code is given or removed, a brand asks for a Spotlight, or a gift is offered or shipped. New and changed codes raise a notification and a content idea; gift emails go to Brand Gifting. Emails that arrived before the first check only fill in the lists. The app checks about once an hour. The weekly recap's "% off" isn't the code's own discount (it can be higher), so the app only takes discounts from code emails and what's typed or pasted in.
- **Paid partnerships:** receivables of kind "Brand deal", counted once they're marked paid.

## Email & calendar connections

`/connections` links Gmail, Outlook (work Microsoft 365) and iCloud. My Day shows a daily brief built from them
(code in `src/lib/connect/`). Railway variables it uses:

| Variable | What it is |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google Cloud OAuth client (Web). Redirect URI: `https://<app>/api/connect/google/callback`. Scopes: gmail.readonly, calendar.readonly. Publish the consent screen to Production so sign-ins don't expire after 7 days. |
| `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` | Entra app registration, multi-tenant. Redirect URI: `https://<app>/api/connect/microsoft/callback`. Delegated Graph permissions: Mail.Read, Calendars.Read, User.Read, offline_access. |
| `MICROSOFT_TENANT` | Optional. Defaults to `organizations` (work accounts). |
| `CONNECT_SECRET` | Optional. Key for encrypting stored tokens; falls back to `AUTH_SECRET`. Changing it means reconnecting every account. |
| `APP_URL` | Optional. Public URL, if the proxy headers aren't right. |
| `HOME_CITY` | Optional. Weather city when not traveling. Defaults to `Birmingham, AL`. |

iCloud needs no setup here: the user pastes an Apple app-specific password on `/connections`.
`travelCityFor(userId, day)` in `src/lib/connect/travel.ts` returns the city to use for weather.
