# Barakah store

A mobile-first online shop for Islamic products in Bangladesh: catalogue, cart, guest checkout with phone verification, cash on delivery, bKash, Nagad and card payments, order tracking, and an admin panel.

Built with Next.js 16, React 19, Tailwind CSS 4, and Postgres through Drizzle ORM (an embedded one, PGlite, on your own computer). In Bangla and English, dark and light.

## Run it

Needs Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local   # then edit it: at least ADMIN_PASSWORD and SESSION_SECRET
npm run db:setup             # creates ./data/pglite with 23 sample products
npm run dev                  # http://localhost:3000
```

The shop is at `/`. The admin panel is at `/admin`, using the password from `ADMIN_PASSWORD`.

## What's in it

| Area | What it does |
| --- | --- |
| Home | Campaign banner, category chips, featured and new products |
| Categories | `/categories`, `/c/[slug]`, with sorting and an in-stock filter |
| Product page | `/p/[slug]`: photos, sizes with their own prices, colours, quantity, stock, sticky Add to cart |
| Search | `/search` with instant suggestions (`/api/search?q=`) |
| Campaigns | `/collection/[slug]`, e.g. Ramadan, with optional start and end dates |
| Cart | Slide-up drawer, saved on the phone, free-delivery progress bar |
| Checkout | Guest only, 3 steps. Phone verified with a 4-digit SMS code when SMS is connected; without it the admin page says "Phone number not checked", so call first. District and area pickers. Coupon field. Prices are always recalculated on the server. |
| Payments | Cash on delivery works now. bKash, Nagad and card appear when they are connected (see below). |
| Orders | Tracking page `/order/[token]` linked in every SMS; return requests within 7 days; `/orders` lists orders placed on that phone |
| Admin | Dashboard (today, 30 days, average order, COD success, low stock), orders (status steps, cash collected, notes), products (photo upload, sizes, colours, stock), campaigns, coupons |
| SEO | Product structured data, sitemap, robots.txt, link previews |

Store settings are in `src/lib/config.ts`: delivery fees and zones, free-delivery threshold, return days, districts and areas. The wording of the Delivery, Privacy, About and Contact pages is in `src/app/(shop)/[page]/page.tsx`. The contact details come from the environment
(`NEXT_PUBLIC_WHATSAPP`, `STORE_EMAIL`, `STORE_ADDRESS`), and each is shown only when it is filled in.

Texts: `t("English")` for the shop's own words and `tr(...)` for names from the database. The Bangla of both is in `src/lib/bn.ts`; a
name without a Bangla stays as it is. The language and the theme are kept in cookies; links from the app bring its own
(`src/proxy.ts`). The colours are at the top of `src/app/globals.css`. The admin panel is in English.

## What still needs your accounts

`src/lib/services.ts` decides what is offered. Nothing is simulated on the live site.

| Service | On your computer (`npm run dev`) | Live, not connected | To connect it |
| --- | --- | --- | --- |
| SMS (codes and order updates) | The code is shown on the screen | No codes; new shop accounts are closed; at most 3 waiting orders for one number | Add your SMS gateway call in `src/lib/sms.ts`, then set `SMS_MODE=live` |
| bKash, Nagad, card | A test page `/pay/[token]` where you approve or fail the payment | Only cash on delivery | Add each merchant API in `src/lib/payments.ts` (`startLivePayment`), and have the provider's callback call `markPaid` or `markFailed` from `src/lib/orders.ts` after verifying it. Then set `PAYMENT_MODE=live`. |

Don't set either to `live` until the code for it is added, because checkout will fail. The admin dashboard lists what is missing.

## Noor app accounts

The daily tracker in the Noor app needs an account. The store hosts it: `/api/app/auth/*` (log in), `/api/app/me`
and `/api/app/tracker`. App accounts (`app_users`) are separate from shop customers. The code is in
`src/lib/app-auth.ts` and `src/lib/oauth.ts`.

In production the app shows only the ways to log in that work. Add the keys to the environment to switch one on:

| Log in with | What it needs | Keys |
| --- | --- | --- |
| Email code | A free [Brevo](https://www.brevo.com) account and a verified sender | `BREVO_API_KEY`, `EMAIL_FROM` |
| Mobile code | The same SMS provider as the shop | `SMS_MODE=live` |
| Google | An OAuth client of type "Web application" in the Google Cloud console | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Facebook (off) | A Meta developer app with Facebook Login | `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` |
| Apple (off) | A paid Apple Developer account, a Services ID and a Sign in with Apple key | `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` |
| Passkey (off) | Nothing. Passkeys belong to the store's web address, so changing the address makes old ones useless | none |

Facebook, Apple and passkeys are turned off for now. To bring one back, change its line in `loginOptions()`
(`src/lib/app-auth.ts`; `oauthReady("apple")`, `oauthReady("facebook")` or `true`) and add its button to `PROVIDERS` in the
app's `LoginPanel.tsx`.

Redirect address to register with each provider: `<store address>/api/app/auth/oauth/<google, facebook or apple>/callback`.

During `npm run dev`, email and mobile codes are shown in the app instead of being sent. If the web version of the app
runs at another address, list it in `APP_WEB_URLS` (separated by commas).

## Before launch

- Replace the sample products and prices from the admin panel, and upload real photos.
- Set `NEXT_PUBLIC_STORE_NAME`, `NEXT_PUBLIC_SITE_URL` (your domain, used in SMS links), `NEXT_PUBLIC_WHATSAPP`, `STORE_EMAIL` and
  `STORE_ADDRESS`.
- Use a long random `ADMIN_PASSWORD` and `SESSION_SECRET`.
- Check that the promises on the pages are true for you: delivery times and fees, the 7 days for returns, and the hours.

## Hosting

Render builds and starts it with `../render.yaml`. The database is Postgres at `DATABASE_URL` (Supabase); uploaded photos are kept in it
too, so nothing is lost when the server restarts. Back up the database.

```bash
npm run build
npm start          # port 3000
```

Without `DATABASE_URL` it uses `./data/pglite`. Only one program at a time may open that folder: stop `npm run dev` before `npm start`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run db:setup` | Create tables and add sample data (only seeds an empty database) |
| `npm run db:push` | Apply changes in `src/db/schema.ts` to the database |
| `npm run typecheck` / `npm run lint` | Checks |
