# Art Nzuri — Complete Product Migration Audit

**Date:** 4 December 2026  
**Status:** Audit and roadmap only. No application code, APIs, schema, prototype files, commits, pushes, or deploys.  
**Master experience source:** `design-reference/art-nzuri/index.html`  
**Playbook:** `docs/art-nzuri/MASTER-FRONTEND-MIGRATION-PLAYBOOK.md` (kept intact; conflicts recorded in §10)  
**Updated companions:** `MASTER-FEATURE-INVENTORY.md`, `IMPLEMENTATION-ROADMAP.md`

---

## Documents read

| File | Present | Use |
|---|---|---|
| `docs/art-nzuri/MASTER-FRONTEND-MIGRATION-PLAYBOOK.md` | Yes | Workflow, JS-only, preservation, approval gates |
| `docs/art-nzuri/IMPLEMENTATION-ROADMAP.md` | Yes | **Revised** to a complete product (frontend + backend + database + admin + integrations) |
| `docs/art-nzuri/MASTER-FEATURE-INVENTORY.md` | Yes | **Re-audited and updated** against the complete prototype |
| `docs/art-nzuri/PROTOTYPE-FIRST-MIGRATION-AUDIT.md` | Yes | This file. Previous “omit / hide / defer unsupported features” recommendations are **superseded** |
| `design-reference/art-nzuri/index.html` | Yes (~290 KB, ~993 lines) | Master UX, IA, interactions, and feature requirements |
| `design-reference/art-nzuri/README.md` | Yes | Confirms demo/sample nature; “taking it live” stack is **not** this repo |
| `design-reference/art-nzuri/.env.example` | Yes | Placeholder third-party names (Shopify, Sanity, Stripe, Anthropic, Resend, FX) |
| `design-reference/art-nzuri/assets/logo/*.svg` | Yes (4 files) | Brand masters; not loaded by `index.html` |
| Production `frontend/`, `backend/src/` | Yes | Actual routes, schema, APIs, admin, tests |

Nothing in this report invents missing documents.

---

## Strategic finding (read first)

### Newly approved strategy (this document)

`index.html` is the master source of truth for the **entire Art Nzuri product experience**, not merely a visual skin.

The objective is a **complete production-ready platform**: frontend, backend, database, admin CMS, media, integrations, validation, and tests.

**Nothing is discarded because its backend does not currently exist.** Missing APIs, tables, admin screens, and third-party services are in-scope work, planned into phases.

Demo implementations inside the prototype (localStorage cart, SVG art, toast forms, fake FX, fake checkout, client SHA-256 “ledger”, Claude-only AI) must **not** be copied. The intended user experience must be rebuilt on Express `/api/v1`, Drizzle, Supabase Auth/Storage, and real business rules.

### What is superseded

The 4 December 2026 frontend-only audit recommended hiding mega leaves, omitting unsupported homepage bands, and parking workshops, gifts, certificates, AI, FX, planner, DNA, 3D gallery, and related work until a later backend brief.

**Those omit / hide / permanently defer recommendations are no longer valid.** They remain in git history and are summarised in Appendix D so prior reasoning is not lost.

### What is not superseded

Existing production business rules still win over prototype demo mechanics:

- JavaScript only. No TypeScript. No Shopify, Medusa, Sanity, or new ORM.
- Authenticated cart and wishlist. No guest localStorage bag for originals.
- One-of-one originals. No quantity stepper on artworks.
- Reservation checkout until live payment is explicitly enabled. No fake payment success.
- Production WebXR / USDZ / size-guide is the wall product. Do not replace it with the prototype CSS camera.
- Private certificate media must not leak. Public verify is a **new** provenance product, not a dump of private files.
- Real catalogue photographs. Never SVG `art()` / `portrait()` / `room()` as live works.
- Uncommitted Phase 0–3 storefront work must be preserved and edited forward (HEAD `cc089fe`).

### Prior Phase 0–3

Phase 0–3 restyled tokens, chrome, homepage, and Explore against existing APIs. That work is **starting material**, not the completed product. It does not match `home()`, `shop()`, or the nine-column house navigation, and it implemented none of the missing backend.

---

## 1. Prototype page and feature inventory

### 1.1 Architecture

Single-file SPA. Hash router `route()` / `V`. In-file sample catalogue `AF` / `AR` / `P` / `COLL` / `WS` / `MC` / `BLOG`. SVG imagery. `localStorage` keys prefixed `nz_`. Forms toast “request noted”. Checkout is a preview.

This is the **UX specification**, not the production implementation.

### 1.2 Hash routes (every screen)

| Hash | Function | Intended production route |
|---|---|---|
| `#home` | `home()` | `/` |
| `#shop`, `#shop-af-*`, `#shop-room-*`, `#shop-col-*`, `#shop-bud-*`, `#shop-ready`, `#shop-new`, `#shop-theme-*`, `#shop-coll-*` | `shop(arg)` | `/explore` + query params |
| `#product-{id}` | `product(id)` | `/artwork/{uuid}` |
| `#artists` | `artists()` | `/artists` |
| `#artist-{id}` | `artist(id)` | `/artists/{slug}` |
| `#artforms` | `artforms()` | `/artforms` (**new**) |
| `#workshops` | `workshops()` | `/workshops` (**new**) |
| `#advisory`, `#book` | `advisory()` | `/advisory` (**new**; `/contact` may remain) |
| `#homes` | `homes()` | `/homes` (**new**) |
| `#business` | `business()` | `/business` (**new**) |
| `#about` | `about()` | `/about` |
| `#journal` | `journal()` | `/journal`, `/journal/{slug}` |
| `#gifting` | `gifting()` | `/gifting` (**new**) |
| `#wishlist` | `wishlist()` | `/account/wishlist` |
| `#cart` | `cartV()` | `/cart`, `/checkout` + bag drawer |
| `#compare` | `compare()` | `/compare` (**new**) |
| `#verify` | `verify()` | `/verify` (**new**) |
| `#certificate-{id}` | `certificate(id)` | `/certificate/{publicId}` (**new**) |
| `#gallery` | `gallery()` | `/gallery` (**new**) |
| `#planner` | `planner()` | `/planner` (**new**) |
| `#dna` | `dna()` | `/dna` (**new**) |
| `#handmade` | `handmade()` | `/handmade` (**new**) |
| `#story` | `story()` | `/story/{slug}` or featured artwork story (**new**) |
| `#viewing`, `#viewing-{id}` | `viewing()` | `/viewing` (**new**) |
| `#studio` | `studio()` | `/studio` (**new**) |
| unknown | `notFound()` | existing `not-found` |

Preserve production UUID/slug URLs. Do not use prototype sample IDs (`pichwai-2`, `Meera Joshi`) as production IDs.

### 1.3 Homepage `home()` order (source of truth)

1. Four-slide framed hero (7s autoplay, dots, prev/next).
2. Trust strip.
3. Proof of the hand (`onlyBand`) — eight authenticity entries.
4. Gallery technology (`toolsBand`).
5. Continue where you left off.
6. Curator’s choice.
7. Popular themes.
8. Master artists row.
9. Explore by artform.
10. Shop by shade.
11. Collector homes teaser.
12. Private advisory / trade.
13. Shop by budget (four INR bands).
14. Artist spotlight.
15. Explore art by state.
16. Workshops teaser.
17. Curated collections.
18. Journal teaser.
19. Promise band + newsletter.

Production today also has a manifesto band and CMS FAQ. **Keep FAQ (P007).** Manifesto may remain if it does not replace a prototype band.

### 1.4 Shop

Sidebar: multi artform, room, colour, budget radios, ready-to-ship, clear. Hash presets also set theme, collection, new. Sort: recommended / price lo / price hi / newest / title A–Z. Cards: photo, Ready/New, wish, compare, add to bag, title, artist, artform, price.

Prototype budget bands: Under ₹50,000 / ₹50k–1.5L / ₹1.5–3L / Above ₹3L.  
Production today uses three different paise bands. **Target:** configurable bands matching the prototype four-band UX, stored as settings, not hardcoded silently as the current three.

### 1.5 PDP `product()`

Salon stage, thumbs, magnifier, lightbox, frame SKUs, add/save, view on wall, listen, compare, share, guided look, certificate, offer, 48h reserve, AI, live viewing, specs, shipping estimator, care, related, studio journey, signs of the hand, raking light, time-of-day.

### 1.6 Shell and overlays

Announcement, util bar (currency, advisor, workshops, sign-in), masthead, nine-column mega, mobile drawer, bag drawer, search overlay, lightbox, wall overlay, guided look, AI drawer, compare tray, sonic pill, toasts, mobile bottom nav (Home / Shop / 3D gallery / Saved / Bag), footer.

Breakpoints: **1000px** and **600px**. Reduced motion kills transitions and tilt.

### 1.7 Demo implementation vs intended product

| Prototype mechanic | Intended production |
|---|---|
| SVG `art()` / `portrait()` / `room()` | Supabase Storage photographs and lookbook photos |
| `localStorage` cart / wish / compare / DNA / recent | Authenticated APIs (compare/DNA/recent may be account-scoped; wish/cart already are) |
| Qty stepper on paintings | **Do not copy.** Originals stay 1-of-1. Quantity belongs on workshops/gifts if those products exist |
| Frame % of painting price | Real frame SKUs or workshop quotes, not invented percentages |
| Toast-only forms | POST to Express + store + notify |
| Fake checkout thank-you | Existing reservation checkout, then live Razorpay when enabled |
| Hard-coded FX | Exchange-rate provider + display rules; charge currency is a product decision |
| Client SHA-256 + “Simulate tamper” | Server append-only provenance. **Never ship a tamper button** |
| Claude `window.claude` | Server-side Anthropic, never `NEXT_PUBLIC_` keys |
| `+91 98100 00000` / `concierge@artnzuri.com` | Admin/CMS site settings. Do not print placeholders |

### 1.8 Identifiable feature count

**F001–F115** remain the original prototype UX inventory.  
**F116–F124** are additional identifiable requirements that were previously folded into notes (site settings, PDP authenticity chips, mega featured panel, live email, live payments, signed URLs, product-type cart lines, breadcrumbs, instant search).

**Total prototype-derived product features: 124.**  
**Production preserve items: 9 (P001–P009).**  
**Open product decisions: 25 (U001–U025), each with a recommended production approach.**

---

## 2. Existing production architecture map

### 2.1 Stack (preserve)

- Next.js App Router, React, **JavaScript only**, Tailwind + `globals.css`
- Express `/api/v1`, Drizzle ORM, postgres-js
- Supabase PostgreSQL, Auth, Storage
- Fonts: Cormorant Garamond + Jost via `next/font` (CSS vars still named `--font-playfair` / `--font-manrope`)

Do not introduce Shopify, Medusa, Sanity, TypeScript, Redis, or a new database.

### 2.2 Schema (28 tables)

`profiles`, `user_roles`, `addresses`, `artists`, `artworks`, `categories`, `artwork_categories`, `collections`, `collection_artworks`, `blogs`, `blog_artworks`, `artwork_images`, `artwork_media`, `artwork_previews`, `wishlists`, `wishlist_items`, `carts`, `cart_items`, `orders`, `order_items`, `inventory_reservations`, `payments`, `refunds`, `shipments`, `webhook_events`, `notification_outbox`, `audit_logs`, `app_settings`.

**Artworks have no** room, colour, theme, ready, new, origin/state, certificate public id, frame options.

**Artists have no** verified flag, years, awards.

**Categories have no** region, GI, materials, state.

**Cart lines have no quantity and no product type** — artwork UUID only.

**`app_settings` keys today:** `whatsapp_enquiry`, `homepage_hero`, `homepage_featured_artist`, `homepage_faq`.

**Email adapter is mock.** Razorpay code exists; keys empty → 503. Certificate/document media are forced private; **no signed-URL API**.

### 2.3 Public and commerce APIs

Exist: health, auth/me, artists, artworks (filters: `q`, `categoryId`, `collectionId`, `artistId`, `minPricePaise`, `maxPricePaise`, `featured`, page/limit), categories, collections, blogs, WhatsApp enquiry, homepage hero/featured/FAQ, auth cart/wishlist/addresses/checkout/orders, payment initiate (503 without keys), Razorpay webhook, admin CMS.

**Do not exist:** `sort`, room/colour/theme/ready/new/state, newsletter, leads, workshops, gifts, compare, planner, DNA, certificates public verify, commissions, viewing bookings, FX, signed URLs, live email.

Public `GET /artists` is pagination only. **`q` exists on admin artist list, not the public list.**

Default artwork order: `createdAt DESC`. Collection hangings: `displayOrder`.

### 2.4 Storefront routes that exist

`/`, `/explore`, `/artwork/{uuid}`, `/artists`, `/artists/{slug}`, `/collections`, `/collections/{uuid}`, `/journal`, `/journal/{slug}`, `/about`, `/contact`, `/privacy`, `/terms`, `/cart`, `/checkout`, `/account/*`, `/auth/login`, `/forbidden`, `/admin/*`, `/dev/ar-poc`.

### 2.5 Storefront routes that must be created

`/artforms`, `/workshops`, `/advisory`, `/homes`, `/business`, `/gifting`, `/compare`, `/verify`, `/certificate/[publicId]`, `/gallery`, `/planner`, `/dna`, `/handmade`, `/story`, `/viewing`, `/studio`.

### 2.6 Tests (do not treat file presence as done)

Frontend: 40 files, **356** `test()` cases (Phase 0–3 plus AR/commerce/unit). No Playwright e2e.

Backend tests that prove behaviour: cart auth, checkout reservation/qty=1, inventory TTL, artwork list newest-first, certificates cannot be public, WhatsApp, homepage CMS, mock email outbox, image constraints, identity provisioning.

Phase 0–3 “Implemented / Browser verified” meant **adapted restyle against existing APIs**, not prototype-complete pages.

### 2.7 Uncommitted work (must be preserved)

HEAD: `cc089fe`.

Modified: homepage, explore, gallery layout, `globals.css`, root layout, artist homepage components, explore filters, icons, loading, mobile nav, header, footer, explore-query, loaders, homepage-artworks, tailwind, several tests.

Untracked: `design-reference/`, `docs/art-nzuri/`, brand SVGs, new shell/homepage components, `storefront-nav.js`, shell/homepage tests.

**Do not reset, stash, or revert.** Future phases edit forward.

---

## 3. Prototype versus production gap analysis

### 3.1 Counts

| Set | Count |
|---|---|
| Prototype-derived product features (F001–F124) | **124** |
| Production preserve (P001–P009) | **9** |
| Tracked product rows | **133** |
| Open decisions (U001–U025) | **25** |

### 3.2 Implementation status (reassessed)

A feature is **not** fully implemented because a page or API file exists.

| Status | F-count | P-count | Meaning |
|---|---|---|---|
| Already implemented and verified | **12** | **9** | Production behaviour exists and is tested. Remaining work is at most visual restyle of an already-correct rule |
| Partially implemented | **45** | **0** | Some UI and/or API exists; prototype experience and/or backend is incomplete |
| Missing | **67** | **0** | No production path yet |

**Fully implemented F IDs (functional):** F033, F046, F079, F081, F082 (as 1-of-1 constraint — qty stepper is **not** a product requirement for originals), F084, F104, F108, F109, F110, F114, F115.

**P001–P009** all exist and are tested. Several still need storefront/admin chrome restyle (also tagged Requires frontend work).

**Partially implemented F IDs:** F001, F004, F005, F006, F007, F008, F009, F010, F011, F013, F015, F019, F021, F022, F025, F026, F027, F030, F031, F032, F034, F035, F036, F038, F039, F041, F042, F044, F047, F050, F056, F057, F058, F063, F064, F066, F067, F068, F069, F074, F080, F085, F088, F106.

**Missing F IDs:** F002, F003, F012, F016, F017, F018, F020, F023, F024, F028, F029, F037, F040, F043, F045, F048, F049, F051, F052, F053, F054, F055, F059, F060, F061, F062, F065, F070, F071, F072, F073, F075, F076, F077, F078, F083, F086, F087, F089, F090, F091, F092, F093, F094, F095, F096, F097, F098, F099, F100, F101, F102, F103, F105, F107, F111, F112, F113, F116, F117, F118, F119, F120, F121, F122, F123, F124.

### 3.3 Work-type gap (multiple tags per feature; see inventory)

| Work type | Approximate F-features that need it |
|---|---|
| Requires frontend work | ~110 (almost every visible surface) |
| Requires backend/API work | ~70 |
| Requires database work | ~55 |
| Requires admin CMS work | ~50 |
| Requires external integration | ~25 |
| Requires product decision before coding the **how** | 25 U-items (recommended defaults below) |

### 3.4 Visual / IA gap (high level)

| Surface | Production now | Prototype target |
|---|---|---|
| Page ground | Cream `#f7f4f0` | White `#ffffff` (dark theme also required) |
| Chrome | Four-link nav, live hrefs only | Nine-column house mega + util bar + 3D gallery tab |
| Home | Partial analogue, wrong order, many bands missing | 19-band `home()` |
| Shop | FILTER_KEYS subset, 3 budget bands, no sort | Full facets + 5-way sort + 4 budget bands |
| PDP | Utilitarian gallery + AR | Salon stage + tools + provenance + offers |
| Secondary pages | Missing routes | 16 additional screens |
| Commerce | `/cart` page, reservation, honest “not paid” | Bag drawer + restyled checkout; **keep reservation semantics** |
| Admin | Maison d’Art console | Out of first visual batches; keep working; restyle later |

---

## 4. F001–F124 and P001–P009 reconciliation

The authoritative per-feature matrix is `MASTER-FEATURE-INVENTORY.md`. Summary by domain:

### 4.1 Chrome — build complete IA, do not hide leaves permanently

Mega, util, footer, and bottom nav must eventually contain every prototype destination. Leaves are added when their route exists in that phase. They are **not** deleted from the inventory.

Dark mode (F002) and site settings (F116) are in Phase 1. Currency selector (F003) waits for the FX phase but the util-bar slot is designed in Phase 1.

### 4.2 Homepage — compose all bands

Homepage Phase 3 implements **all 19 prototype bands** plus preserved FAQ. Bands bound to APIs that arrive later render an honest empty omit until those APIs ship, then appear without a second homepage rewrite. That is composition-complete, data-progressive — not feature deletion.

### 4.3 Shop — implement missing filters and sort as real APIs

Room, colour, theme, ready, new, origin/state, multi-artform, and `sort` are **backend work**, not omitted UI. Ready/New are derived from published rules (U021 recommended defaults), not guessed from `isPurchasable`.

### 4.4 PDP — restyle around real AR; add the rest as products

Keep P004. Add magnifier, share, related, authenticity chips, then offers, 48h hold, certificates, AI, viewing, journey, hotspots in their phases. Do not invent frame percentages or shipping ETAs.

### 4.5 New product lines — first-class

Workshops, masterclasses, gifts, viewing, commissions, collector homes, advisory, business, planner, DNA, 3D gallery, verify/certificates are **in-scope product** with schema, admin, APIs, and tests.

### 4.6 Production preserve

P001–P009 stay. Live payment (F120) extends P003; it does not replace reservation with a fake thank-you.

---

## 5. Backend compatibility report

### 5.1 Reuse as-is (no new tables)

Artworks CRUD + images, artists, categories, collections, blogs, homepage hero/featured/FAQ, WhatsApp settings, auth, profiles, addresses, cart, wishlist, checkout reservations, orders, shipments, refunds skeleton, admin metrics, audit logs, AR previews, inventory locking.

### 5.2 Extend existing tables / settings

| Extension | Features |
|---|---|
| `app_settings` new keys (contact, social, hours, announcement, budget bands, hero slides) | F004, F010, F014, F026, F105, F116 |
| `artworks` merchandising columns or tag tables | F020, F023, F028, F035, F036, F039 Ready/New, F090, F091 |
| `artworks` public certificate id + origin | F052, F071, F072 |
| `artists` verifiedAt, yearsActive, awards jsonb | F065, F064, F021 |
| `categories` region, state, materials, giFlag | F066, F028 |
| `cart_items` product type / option jsonb (or sibling item tables) | F045, F077, F078, F122 |
| `profiles` theme preference optional | F002 |
| Homepage hero JSON → slides[] | F014 / U022 **done** (JSONB on `homepage_hero`, no new table) |
| Notification adapter: mock → Resend/SendGrid | F119 |
| Razorpay env enablement | F120 |
| Public artist `q` + location/style filters | F063, F085, F124 |

### 5.3 New tables (indicative; designed per phase, not invented in this audit as frozen DDL)

Leads, newsletter_subscribers, offers, artwork_holds (48h, distinct from checkout reservations), workshops + sessions + bookings, gift_cards + redemptions, viewing_slots + bookings, commissions, lookbook_homes, comparison_sets, planner_plans, dna_profiles, exhibitions + placements, story_beats, artwork_hotspots, journey_events, provenance_events, exchange_rates, frame_skus.

Exact DDL belongs in the implementing phase, with migrations and RLS/grants matching existing `maison_app` patterns.

### 5.4 Must not weaken

- Service role never in the browser / `NEXT_PUBLIC_`
- Certificate/document CHECK `access_level = private`
- Cart unique(cartId, artworkId) for originals
- Checkout FOR UPDATE + 900s TTL until product changes TTL
- Refunds do not auto-restock
- Admin-only role assignment

---

## 6. External integrations

Do **not** sign up or configure credentials in this run.

| Integration | Why | Features | Options | Credentials | Cost uncertainty | Security | Blocks |
|---|---|---|---|---|---|---|---|
| Email provider | Outbox is mock; newsletter, leads, gifts, orders need real send | F032, F053, F074, F076, F078, F101, F103, F119 | Resend or SendGrid (named in prototype `.env.example`) | API key server-only | Low–medium; usage-based | Never `NEXT_PUBLIC_`; keep outbox + retry | Phase 8 go-live (Phase 8 can ship store + admin with mock, but “production-ready” needs a provider) |
| Razorpay | Live capture; code already in `payment.service.js` | F081 capture, F078, F077 paid, F112, F120 | Razorpay (India). Stripe optional later for international | Key ID/secret + webhook secret | Transaction fees | Webhook signature; no keys in frontend except publishable if Checkout.js | Phase 13. Until then keep reservation honesty |
| Stripe | Prototype README international payments | F120 optional | Stripe | Publishable + secret | Transaction fees | Same | Optional; **product decision** |
| Exchange-rate API | Honest FX display | F003 | Any bank/ECB/open FX API | API key if required | Low | Cache server-side; never treat display FX as charge without policy | Phase 13 display; checkout remains INR until U008 says otherwise |
| Anthropic | Nzuri AI advisor | F055, F094, F101 brief helper | Anthropic Messages API | `ANTHROPIC_API_KEY` server-only | Token usage; can be material | Rate limit; catalogue-grounded; no invented works; never browser key | Phase 12 |
| QR library | Certificate QR | F072, F111 | `qrcode` npm or SVG; prototype used cdnjs 1.4.4 | None | None | Generate from canonical verify URL only | Phase 10 (library needs approval as a new package) |
| Calendar / video | Viewing + workshops | F102, F077 | Cal.com, Google Calendar, or first-party slots + Meet/Zoom links | OAuth or API token | Medium | Least-privilege calendar scope | Phase 9 can ship first-party slots without Google |
| WhatsApp Business API | Beyond `wa.me` | F104 optional | Meta Cloud API | Business token | Medium | Server-only; keep current wa.me until approved | Does **not** block; current enquiry URL works |
| Image CDN / tiling | Deep zoom | F043, F044 | Cloudinary, Imgix, or in-app zoom on full-res Storage | CDN keys | Medium | Signed transforms | Does **not** block v1 magnifier on existing images |
| Browser Speech / Web Audio | TTS, mic, tanpura | F048, F095, F096, F098 | Native APIs | None | None | Permission UX; no autoplay surprise | Does not block |
| Model-viewer / WebXR | Already in production | P004, F047, F088 | Keep | None new | None | HTTPS | Already unblocked |
| `next/font` Google fonts | Already in production | F001 | Keep Cormorant + Jost | None | None | OFL | Already unblocked |
| Algolia | Prototype README only; **not** in `index.html` behaviour | F085, F124 | Optional later | Admin + search keys | Medium | Restrict search key | **Not required** for v1; Postgres `ILIKE` first |
| HubSpot / GA4 / Clarity | README only, not in HTML | — | Optional later | Various | Varies | Privacy/cookie | **Not required** for prototype parity |
| Shopify / Sanity / Medusa | README “taking it live” | — | **Rejected** | — | — | — | Do not introduce (U006) |

---

## 7. Unresolved product decisions

These still need your approval of the **how**. The new strategy already answers **whether** (implement the experience). Recommended defaults are listed so Phase 1 can start after one approval.

| ID | Question | Recommended production approach |
|---|---|---|
| U006 | Shopify/Sanity vs current stack | **Stay on Next.js + Express + Supabase + Drizzle.** Ignore prototype README store engines |
| U007 | Dark mode | **Implement.** `html.nz-dark`, persist `localStorage`; optional later profile field |
| U008 | Multi-currency | **Display conversion** from a real rate API; **charge INR** until Razorpay multi-currency is approved |
| U010 | CSS wall vs AR | **Keep production WebXR/USDZ/size-guide as the wall product.** Restyle. CSS rooms are lookbook decoration only |
| U011 | 3D gallery vs AR | **Both.** AR stays on PDP. `/gallery` is a CMS exhibition walkthrough (CSS/WebGL rooms), not a replacement for AR |
| U012 | Real contact details | **You must supply** email, phone, studio city. Until then CMS fields empty; **never** print `+91 98100 00000` |
| U013 | Real social URLs | **You must supply** handles. Empty keys omitted from footer |
| U014 | 7-day returns / worldwide customs | **`/terms` and `/privacy` win.** About restyle must not contradict them. Update legal pages only with your legal copy |
| U015 | Framing | **Real frame SKUs** in Phase 9, not % of painting price. Until then WhatsApp quote, no fake +8%/+15% |
| U016 | Gift cards | **Implement** as a product line (Phase 9). Confirm 24-month validity |
| U017 | Qty on originals | **Never.** 1-of-1 remains. Quantity only on workshops/gifts if those SKUs allow it |
| U018 | Guest cart | **Keep auth-only** for artwork cart/wishlist. Do not weaken inventory |
| U021 | Ready / New | **Ready** = `status=published` AND `isPurchasable` AND optional `readyToShip` flag. **New** = published within N days (CMS setting, default 30) |
| U022 | 4-slide hero | **Done:** `homepage_hero.slides[]` (up to 4), each with real image + CTA to live UUID/slug; dual-read of legacy single-image JSON |
| U023 | Sort | **Add `sort`** to `GET /artworks`: `recommended` \| `price_asc` \| `price_desc` \| `newest` \| `title_asc` |
| U024 | Payment badges | Show only methods actually enabled. Hide until F120 |
| U002 / U025 | “My workshops” | Account bookings at `/account/workshops` once F077 exists; util link goes there when authenticated, else `/workshops` |
| U003 | Mega by region | Filter `/artists?location=` or `/explore` origin once origin exists |
| U004 | Journal sub-leaves | Real blog slugs or dedicated pages; no duplicate “coming soon” |
| U005 | Occasion mega | Gift occasion tags, not three aliases of `#gifting` |
| U009 | Public ledger | **Server append-only provenance events.** Public verify of hashes. **No tamper button** |
| U020 | Commission entry | One workflow: `/studio` + artist profile CTA + advisory can deep-link |
| U001 / U019 | Dead handlers | Implement concierge as WhatsApp modal using **admin** number; drop unused `cstitle` unless studio form needs it |
| Budget bands | 3 production vs 4 prototype | **Four prototype bands**, CMS-configurable |
| Search typing | Instant vs submit | **Debounced server search** in overlay (F124); Explore URL remains shareable |
| 3D gallery fidelity | CSS boxes vs photogrammetry | **v1 CMS rooms + real artwork images** on walls. Photogrammetry out of v1 |
| Email provider | Resend vs SendGrid | **Resend** unless you prefer SendGrid |
| Calendar | Google vs first-party | **First-party slots** in v1; Meet URL field on booking |
| Admin chrome | When to restyle | After storefront Phase 7, token uptake; full admin visual in Phase 14 |

**Still required from you (cannot default):** U012 contact facts, U013 social URLs, U014 legal copy if About would otherwise contradict terms, confirmation of gift-card validity and workshop paid-vs-reservation.

---

## 8. Recommended complete-product phases

Each phase is one Cursor Agent run: frontend + backend + database + admin + tests for that slice. Details: `IMPLEMENTATION-ROADMAP.md`.

| Phase | Name | Why this order |
|---|---|---|
| **1** | Design system, global chrome, site settings, dark mode | Every later page sits in this shell. Small `app_settings` expansion |
| **2** | Catalogue merchandising + complete shop | Unblocks homepage themes/shade/state/sort and mega shop columns |
| **3** | Complete homepage | Composition of all 19 bands on live data |
| **4** | Artwork PDP + preserved AR | Core conversion surface |
| **5** | Artists, artforms, collections, journal | Directory IA |
| **6** | House pages: about, handmade, homes, advisory/business surfaces, legal restyle | Brand + lookbook |
| **7** | Cart drawer, wishlist, checkout restyle, account, login | Commerce chrome; **keep reservation** |
| **8** | Concierge CRM: newsletter, leads, offers, 48h hold + live email adapter | Forms become real |
| **9** | Workshops, gifts, viewing, commissions, frames, product-type cart | New product lines |
| **10** | Certificates, verify, QR, ledger, signed URLs | Provenance |
| **11** | Collector tools: compare, planner, DNA, colour match, finder, 3D gallery, looking tools, story, journey | Experiential |
| **12** | Nzuri AI advisor (Anthropic server-side) | External, safety-sensitive |
| **13** | FX display, live Razorpay, shipping matrix, payment badges | Money |
| **14** | Hardening, admin chrome, full QA | Definition of done |

Phases 1–7 can start with mock email and deferred payments. Phases 8 and 13 need credentials you provide. Phase 12 needs `ANTHROPIC_API_KEY`.

---

## 9. Risks and dependencies

1. **Uncommitted Phase 0–3 tree** — edit forward only.
2. **Scope is now a full platform**, not a restyle. Calendar time is many sequential Agent runs.
3. **Empty live catalogue** — UI must look finished when lists are `[]`.
4. **Cart model change** (F122) is the highest schema risk; originals must stay unique 1-of-1 lines.
5. **48h PDP hold vs 15-minute checkout reservation** — different tables; naming must stay distinct.
6. **Public certificates vs private media** — signed URLs + rate-limited verify; enumeration resistance.
7. **Legal copy** — prototype worldwide shipping / 7-day returns / payment badges are unsafe until you confirm.
8. **AI hallucination** — must be catalogue-grounded and disclosed.
9. **New npm packages** — QR, email SDK, optional FX client — each needs approval inside its phase.
10. **Playbook conflict** — playbook still says no new APIs without a separate backend approval. This strategy folds backend into each phase **with your explicit phase approval**. See §10.
11. **Test suite** — many tests lock current DOM and “do not ship prototype fake links”. Those assertions must be updated **when the destinations become real**, not weakened.
12. **Admin last for chrome** — CMS must keep working while storefront changes.
13. **Payment go-live** — business, PCI, and webhook ops; not just a UI toggle.
14. **Agent run size** — Phase 9 and 11 are the largest; if a run overflows, split only along the phase’s own sub-slices, not back into omit-the-feature.

---

## 10. Playbook — proposed amendments (file not edited)

The playbook remains the workflow document. These lines **conflict** with the newly approved complete-product strategy. Proposed replacements for a later playbook edit (not done in this run):

| Playbook line | Conflict | Proposed replacement |
|---|---|---|
| §1 “Prototype = Design and user experience” only | Experience now includes full product behaviour | Prototype = experience **and** feature requirements. Production stack = implementation |
| §2 “No new backend APIs, database tables or migrations without explicit approval” | Backend is now in-scope per phase | No schema/API change **outside an approved phase**. Approved phases may include specified DDL and routes |
| §3 Step 3 “propose a safe alternative” when backend is missing | Alternatives were used to omit features | Specify the production backend to build; wait for phase approval |
| §3 “Do not invent API endpoints or data fields” | Still true as drive-by invention | Invent nothing ad hoc; implement only the phase’s specified contract |
| §7 tracker “frontend migration” | Work is full-stack | Complete product migration |
| §8 Done when “approved prototype pages” migrated | Done when **all** prototype features are production-ready | Update definition of done to include APIs, admin, tests, and integrations |

Approval gates, JS-only, no fake checkout, preserve AR/cart/wishlist/1-of-1, and “never assume approval from silence” stay.

---

## 11. Exact recommended next action

1. Review this audit, the updated inventory, and the new roadmap.
2. Confirm or correct §7 recommended defaults — especially U012/U013 (real contact/social), U014 (legal), gift-card validity, and workshop paid-vs-reservation.
3. Approve **Phase 1 only** (design system, complete chrome, dark mode, site-settings CMS).
4. Do not start Phase 2+ until Phase 1 is verified.
5. Do not treat old Phase 4 (PDP restyle-only) as the next step.

**Suggested approval line:**

> Approve the complete product-migration audit. Use recommended defaults in §7 except where I comment. Implement new Phase 1 only (design system, global chrome, dark mode, site settings). Preserve uncommitted work. Do not commit.

---

## 12. Integrity

- Application source: **not modified**.
- Database / APIs / dependencies: **not modified**.
- `design-reference/art-nzuri/`: **not modified**.
- Playbook: **not modified**.
- Inventory and roadmap: **updated** as required by this task.
- Git: no commit, push, deploy, reset, stash, or revert.

---

## Appendix A — Homepage mapping

| Prototype band | Production today | Phase |
|---|---|---|
| 4-slide hero | CMS `slides[]` (up to 4 photos) + fallback salon image | **Shipped** 10 December 2026 |
| Trust | Restyled strip | 3 |
| Proof of the hand | Missing | 3 composition; destinations fill in 10–11 |
| Tools | Missing | 3 composition; tools fill in 4/11/12 |
| Continue browsing | Missing | 3 UI + 11 persistence |
| Curator | Partial | 3 |
| Themes | Missing | 2 data + 3 band |
| Artists row | Partial | 3 / 5 |
| Artform tiles | Categories; often empty | 3 / 5 |
| Shade | Missing | 2 + 3 |
| Homes teaser | Missing | 3 + 6 |
| Advisory | Contact teaser | 3 + 6 + 8 |
| Budget | 3 bands | 2 configurable 4 bands + 3 |
| Spotlight | Partial | 3 |
| State | Missing | 2 + 3 |
| Workshops | Missing | 3 teaser + 9 |
| Collections | Partial | 3 / 5 |
| Journal | Partial / omit empty | 3 / 5 |
| Promise + newsletter | Missing form | 3 band + 8 POST |
| FAQ | Present | Preserve throughout |

## Appendix B — Shop filter mapping (now implement, do not omit)

| Prototype | Production today | Target |
|---|---|---|
| Artform multi | Single `categoryId` | Multi `categoryId` or `categoryIds` |
| Room | None | Artwork room tags + query |
| Colour | None | Colour tags + query |
| Budget 4 bands | 3 `PRICE_BANDS` | CMS 4 bands |
| Ready | None | Flag or rule + query |
| New | None | Rule + query |
| Theme | None | Theme tags + query |
| Collection | `collectionId` | Keep |
| Sort 5 ways | `createdAt DESC` | `sort` API |
| q overlay instant | Submit `q` | Debounced GET in overlay + Explore URL |

## Appendix C — New routes vs existing

Keep: `/`, `/explore`, `/artwork/{uuid}`, `/artists`, `/artists/{slug}`, `/collections`, `/collections/{uuid}`, `/journal`, `/journal/{slug}`, `/about`, `/contact`, `/privacy`, `/terms`, `/cart`, `/checkout`, `/account/*`, `/auth/login`, `/admin/*`.

Add: `/artforms`, `/workshops`, `/advisory`, `/homes`, `/business`, `/gifting`, `/compare`, `/verify`, `/certificate/[publicId]`, `/gallery`, `/planner`, `/dna`, `/handmade`, `/story`, `/viewing`, `/studio`.

## Appendix D — Superseded 4 December 2026 recommendations (historical)

The previous audit’s safe defaults were: omit dark mode, INR only, hide dead mega leaves, no sort, omit themes/shade/state/workshops/newsletter, AR only (no 3D nav), legal URLs win, no gift/qty/guest cart.

**Keep:** INR **charge** until FX/payments; legal URLs win; no qty on originals; no guest artwork cart; AR is the wall product; never print placeholder phone; no fake checkout.

**Withdraw:** hiding or permanently deferring prototype features for lack of backend. Those features are now phased full-stack work.
