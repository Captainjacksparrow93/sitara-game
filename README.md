# Sitara by Winnie · Gem Rush

A 3D, touch-screen game for event booths that captures visitor leads (name + mobile required, email optional)
and stores them in **Neon Postgres**. Built with Next.js + three.js (React Three Fiber) and deploys to **Vercel**.

| Start screen | Gameplay | Results |
| --- | --- | --- |
| ![Attract](docs/screenshots/attract.png) | ![Gameplay](docs/screenshots/gameplay.png) | ![Results](docs/screenshots/results.png) |

## The experience

1. **Attract loop** – a rotating brilliant-cut diamond with orbiting gems, star-dust tunnel and live "Top Sparklers" board. Tap anywhere to start.
2. **Register** – name, mobile (`+91` by default), optional email, and an opt-in for marketing. Big built-in on-screen keyboard for touch panels.
3. **How to play** – gem values, the **Sitara Star** (starts a 6-second *Sitara Rush* with double points) and the **Cursed Onyx** (−3 seconds).
4. **Play (45 s)** – 3D gems fly toward the player out of a star tunnel; tap to shatter them into sparkles. Combos build up to ×5, the pace ramps up, onyx gets more common.
5. **Results** – animated score, rank among all players, a reward tier your staff can honour (*Pearl → Emerald → Ruby → Diamond*), leaderboard with the player highlighted, fireworks. Returns to the attract loop automatically.

All sound is synthesised in the browser and fonts are self-hosted, so nothing is downloaded from third-party CDNs at the venue.

## Built for a real booth

- **Offline-safe leads.** Every registration is written to the kiosk's local storage first, then synced. If the venue Wi-Fi drops, players keep playing and the queue retries every 20 s until every lead reaches Neon. Re-sending is idempotent (each play has a UUID), so no duplicates.
- **Walk-away reset.** Unfinished forms reset after 75 s of no touches; results reset after 35 s.
- **Kiosk hardening.** No long-press menus, pinch-zoom or text selection; a faint ⛶ button (top-right of the start screen) toggles full screen.
- **Privacy.** Public leaderboards show only first name + last initial (e.g. *Priya S.*). Phone numbers and emails never leave the server except through the protected admin export.
- **Portrait or landscape.** Layout adapts to either orientation of the touch panel.
- **Lower-powered PCs.** Add `?lite` to the URL to drop bloom and render at 1× resolution.

## Deploy (Vercel + Neon)

1. Push this repo to GitHub and **Import** it in Vercel (framework: Next.js – defaults are fine).
2. In the Vercel project → **Storage** → add **Neon** (or create a project at neon.tech and copy its connection string).
   This sets `DATABASE_URL`.
3. Add environment variable **`ADMIN_KEY`** – a long random secret for the staff page.
4. Deploy. The `plays` table is created automatically on the first request (or run `db/schema.sql` in the Neon SQL editor, which also adds a handy `leads` view).

Optional settings (redeploy after changing):

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_GAME_SECONDS` | `45` | Round length (20–180) |
| `NEXT_PUBLIC_COUNTRY_CODE` | `+91` | Phone prefix; `+91` enforces 10-digit Indian mobiles |
| `NEXT_PUBLIC_ONSCREEN_KEYBOARD` | `true` | Set `false` if the panel has its own OS keyboard |

Reward tiers and their messages live in `lib/config.ts`.

## Getting the leads

- Open **`/admin`** on any device, enter `ADMIN_KEY` → see every lead (one row per mobile number, with plays, best score, opt-in) and **Download CSV**.
- Or query Neon directly: `SELECT * FROM leads;` (after running `db/schema.sql`) or `SELECT * FROM plays;`.

## Running the kiosk

- Use Chrome/Edge. For a locked-down full screen: `chrome --kiosk --app=https://your-app.vercel.app`
  (Windows touch panels: also disable edge-swipe gestures and set the display to never sleep).
- Tap once on the start screen so the browser allows sound.
- Load the page while online. After that it keeps working through short network drops; avoid refreshing while offline.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL and ADMIN_KEY
npm run dev
```

Without a database the game still runs; leads just wait in the local queue.

## Project layout

```
app/                 Next.js pages + API routes (/api/plays, /api/leaderboard, /api/admin/leads)
components/three/    3D scene: gems, star tunnel, particle bursts, gameplay
components/ui/       Screens: attract, register + on-screen keyboard, how-to, HUD, results
lib/                 Config, validation, Neon access, offline sync queue, audio synth
db/schema.sql        Database schema + leads view
```
