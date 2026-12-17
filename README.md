# Sitara by Vini · Play & Win

A 3D touch-screen kiosk for the **Sitara by Vini** event booth. Visitors register (name + mobile required, email
optional), pick one of **three games**, and unlock a **discount coupon** if they score high enough.
Built with Next.js + three.js (React Three Fiber), stores everything in **Neon Postgres**, deploys to **Vercel**.

The look follows [sitarabyvini.com](https://sitarabyvini.com): plum and lilac with gold, Playfair Display + Montserrat,
the ✦ sparkle motif, the brand logo and the brand taglines.

## The games

| Game | Input | Round | How to score |
| --- | --- | --- | --- |
| **Sparkle Catch** | Tap | 45 s | Tap jewels flying toward you. The **Sitara Star** starts a double-points rush. **Bombs** (black, red warning ring, white skull, lit fuse) cost 3 s and your combo. |
| **Royal Ring Toss** | Swipe up | 45 s | Throw gold rings onto velvet stands: 150 / 250 / 400 points by distance, ×1.5 for a perfect, ×2 on the glowing golden stand. |
| **Jewel Match** | Swipe / tap-tap | 60 s | Classic match-3 on a 7×7 board. Cascades multiply points; matches of 4 or 5 add 1–2 s; the streak breaks after 4 s without a match. |

### Milestones and coupons (every game)

A milestone bar under the timer fills as you score:

- **10,000 points → 10% off**
- **20,000 points → 20% off**

Crossing a milestone plays a celebration. On the results screen the player gets a coupon code such as
`SITARA10-1A2B3C4D`, saved against their mobile number. The leaderboard (one per game) shows a **10% OFF** /
**20% OFF** badge next to everyone who earned one. Thresholds live in `lib/config.ts` (`MILESTONES`).

The discount is always computed on the server from the score. If the kiosk is offline, the same code is derived
locally from the session id and saved to Neon once the connection is back.

## Flow

Attract loop (logo, offer, rotating leaderboards for all three games) → Register → **Choose a game** → How to
play → 3-2-1 → Play → Results (score, rank, coupon, leaderboard) → Play again, Other games, or Done.

## Data (Neon)

Tables are created automatically on first request (see also `db/schema.sql`):

| Table | One row per | Key columns |
| --- | --- | --- |
| `players` | mobile number | name, phone (unique, E.164), email, marketing_consent, created_at |
| `game_sessions` | game played | player_id → players, mode (catch/toss/match), score, treasures, best_combo, discount_pct, started_at, completed_at |
| `coupons` | milestone reached | code (unique), player_id, session_id (unique), discount_pct, created_at, **redeemed_at** |

The lead is saved the moment the form is submitted, even if the visitor walks away before playing.

## Staff dashboard: `/admin`

Sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`. You get:

- totals: players, games played, marketing opt-ins, coupons won, coupons redeemed
- **Players**, **Game sessions** and **Coupons** tabs with search
- **Download CSV** for each tab
- **Mark redeemed** on a coupon when a customer uses it at the counter

The session is an httpOnly signed cookie that lasts 12 hours.

## Deploy (Vercel + Neon)

1. In Vercel: **Add New → Project → Import** `sitara-game` from GitHub (framework Next.js, defaults are fine).
2. **Settings → Environment Variables**:
   - `DATABASE_URL`: Neon pooled connection string (Neon console → project `sitara-game` → Connect)
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`: staff login for `/admin`
3. Recommended: **Settings → Functions → Region** = Singapore (`sin1`), the same region as the Neon database.
4. Deploy, then open the site once to create the tables.

Optional settings (redeploy after changing):

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_GAME_SECONDS` | per game | Force one round length for all games (20–180) |
| `NEXT_PUBLIC_COUNTRY_CODE` | `+91` | Phone prefix; `+91` enforces 10-digit Indian mobiles |
| `NEXT_PUBLIC_ONSCREEN_KEYBOARD` | `true` | Set `false` if the panel has its own OS keyboard |

## Shopify (sitarabyvini.com) coupons

Every coupon the game issues is also created in Shopify as a discount code that **only that player's
customer account can use, once** (matched by email, then mobile number; a customer is created, tagged
`sitara-game`, if they don't have one). Upgrading to a better discount replaces the old Shopify code.

- Online order uses the code → the "Order creation" webhook marks it **redeemed** in `/admin` (with the order number).
- Marked redeemed at the counter → the code is **removed from Shopify**, so it can't be used twice. *Undo* puts it back.
- `/admin` → Coupons shows each code's Shopify status; **Sync to Shopify** pushes any pending ones and retries failures.

Setup:

1. **Shopify Dev Dashboard** (dev.shopify.com → your app): in the app's version/configuration, set Admin API scopes
   `write_discounts`, `read_discounts`, `read_customers`, `write_customers`, release it, and **install it on the store**.
   From **Settings** copy the **Client ID** and **Client secret**.
2. Order webhook (either way works):
   - in the app configuration add an `orders/create` webhook subscription to `https://sitara.monkmediaone.tech/api/shopify/orders`
     (signed with the client secret, nothing more to copy), **or**
   - Shopify admin → Settings → Notifications → Webhooks → *Order creation*, JSON, same URL; copy its signing secret into `SHOPIFY_WEBHOOK_SECRET`.
3. Vercel → Environment Variables, then redeploy:

| Variable | Example | Purpose |
| --- | --- | --- |
| `SHOPIFY_STORE` | `sitarabyvini-fuetjdgp.myshopify.com` | The store's *.myshopify.com* domain (not the custom domain) |
| `SHOPIFY_CLIENT_ID` | | App Client ID |
| `SHOPIFY_CLIENT_SECRET` | | App Client secret (the game fetches 24-hour access tokens with it) |
| `SHOPIFY_WEBHOOK_SECRET` | | Only for a webhook made in Settings → Notifications |
| `SHOPIFY_COUPON_DAYS` | `30` | Days a code stays valid online (`0` = no expiry) |
| `SHOPIFY_ADMIN_TOKEN` | `shpat_…` | Instead of client ID/secret, if you have an older custom-app token |

4. In `/admin` → Coupons, click **Sync to Shopify** once to push coupons won before the link was set up.

Customers must be **signed in** at checkout (or use the same email) for Shopify to accept a customer-only code.

## Built for a real booth

- **Offline-safe.** Leads and scores are queued in local storage first and retried every 20 s; every write is an idempotent upsert, so there are no duplicates.
- **Walk-away reset.** Form, game menu and how-to reset after 75 s idle; results after 35 s.
- **Kiosk hardening.** No long-press menus or pinch-zoom; a faint ⛶ button (top-right of the start screen) toggles full screen.
- **Privacy.** Public leaderboards show only first name + last initial. Phone and email are visible only in `/admin`.
- **Portrait or landscape**, and `?lite` in the URL for lower-powered PCs (no bloom, 1× resolution).

## Running the kiosk

- Chrome/Edge in kiosk mode: `chrome --kiosk --app=https://your-app.vercel.app`. On Windows, disable edge-swipe gestures and screen sleep.
- Tap once on the start screen so the browser allows sound.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD
npm run dev
```

On Windows PowerShell use `npm.cmd install` / `npm.cmd run dev` if scripts are blocked.

## Project layout

```
app/                 Pages + API routes (/api/plays, /api/leaderboard, /api/admin/*)
components/three/    3D scene: CatchGame, TossGame, MatchGame, gem models, backdrop, particles
components/ui/       Screens: attract, register + keyboard, choose, how-to, HUD + milestone bar, results
lib/                 Config + milestones, modes, validation, Neon access, admin auth, offline queue, audio
db/schema.sql        Database schema
```
