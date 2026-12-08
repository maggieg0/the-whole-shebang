# The Whole Shebang

Maggie's life command center: one place for work, home, money, content, bills, everything she owns, and the car.
It's a website that also **installs like an app** on a phone or computer.

## What's in it

| Area | What it does |
| --- | --- |
| 🏠 Dashboard | Today's focus (overdue, due today, high priority), this month's spending, bills due in the next 2 weeks, content pipeline, car reminders |
| 💼 Work · 🏡 Home & chores · ✨ Personal | To-do lists with due dates, priority, notes. Chores can repeat (daily, weekly, monthly, yearly) and come back on their own when checked off |
| 🎬 Content | A board from Idea → Drafting → Ready → Scheduled → Posted, with platform, post date, link and caption notes |
| 💰 Money & spending | Monthly budget by category, a spending/income log, month-by-month view |
| 🧾 Bills | What's overdue, due this week, and later. "Mark paid" logs it in spending and moves it to the next due date |
| 📦 Inventory | Every item and where it lives, searchable ("where's my…?"), filter by location, optional value |
| 🚗 Car | Service log per car, odometer, and "coming up" reminders by date or mileage |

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

- `src/lib/sections.ts` lists every area; nav and dashboard read from it.
- Each area lives in `src/app/(app)/<area>/` with a `page.tsx` and an `actions.ts`.
- Money is stored in cents; calendar dates are stored at midnight UTC.
- Native app later: the data layer is plain Postgres, so an Expo app can be added on top with an API.
