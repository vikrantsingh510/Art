# Art Nzuri — Complete Product Implementation Roadmap

**Status:** Strategy revised 4 December 2026. This is a **complete product** migration (frontend + backend + database + admin + integrations), not a frontend-only restyle.  
**Companion:** [MASTER-FEATURE-INVENTORY.md](./MASTER-FEATURE-INVENTORY.md) · [PROTOTYPE-FIRST-MIGRATION-AUDIT.md](./PROTOTYPE-FIRST-MIGRATION-AUDIT.md)  
**Playbook:** [MASTER-FRONTEND-MIGRATION-PLAYBOOK.md](./MASTER-FRONTEND-MIGRATION-PLAYBOOK.md)  
**Master experience:** `design-reference/art-nzuri/index.html`

**Phase 1 implemented 4 December 2026** (chrome + `app_settings` site key + dark mode). Do not commit, push, or deploy unless asked. JavaScript only. Preserve uncommitted Phase 0–3 work. Do not modify `design-reference/art-nzuri/`.

---

## What changed

| Previous roadmap | This roadmap |
|---|---|
| Visual restyle on existing APIs (old Phases 0–8) | Every prototype feature as production-ready product |
| Unsupported features hidden or parked in 9–13 | Unsupported features **built** (schema, API, admin, UI, tests) |
| “No new tables unless a later backend brief” | New tables and routes are **in-scope inside the approved phase** |
| Phase 0–3 marked complete | Phase 0–3 are **starting material**, not done |
| Next step was old Phase 4 PDP restyle | **Phase 1 implemented**; next is **Phase 2** (catalogue merchandising + shop) |

Historical Phase 0–3 evidence (fonts, tokens, partial homepage, Explore FILTER_KEYS) remains in git as uncommitted storefront work and is reused, not reset.

---

## Principles

1. **Prototype UX, production mechanics.** Rebuild the intended experience. Do not port localStorage, SVG catalogue, toast-only forms, or fake payment success.
2. **Preserve live business rules.** Auth cart/wishlist, 1-of-1 originals, reservation checkout until Razorpay is enabled, WebXR/USDZ/size-guide, private certificate media, existing URLs.
3. **Full stack per phase.** Related UI, Express routes, Drizzle schema, admin screens, and tests ship together.
4. **Honest empty.** If a list API returns `[]`, omit or show an empty state. Never fake artists, artworks, or bookings.
5. **Growing IA.** Mega/footer leaves appear when their route exists. They are not deleted from the inventory.
6. **One Agent run per phase.** Do not silently expand scope. Stop after the phase report.
7. **Credentials are yours.** Do not sign up for Resend, Razorpay live, Anthropic, or calendars inside an Agent run.

---

## Phase map

```
Historical 0–3  Tokens / partial chrome / homepage analogue / Explore subset
                [Starting material — not prototype-complete]
────────────────────────────────────────────────────────────────
Phase  1  Design system, global chrome, dark mode, site settings
Phase  2  Catalogue merchandising + complete shop
Phase  3  Complete homepage
Phase  4  Artwork PDP + preserved AR
Phase  5  Artists, artforms, collections, journal
Phase  6  House pages, handmade, collector homes, advisory/business surfaces
Phase  7  Cart drawer, wishlist, checkout restyle, account, login
Phase  8  Concierge CRM + live email adapter
Phase  9  Workshops, gifts, viewing, commissions, frames
Phase 10  Certificates, verify, QR, ledger, signed URLs
Phase 11  Collector tools (compare, planner, DNA, 3D, looking tools)
Phase 12  Nzuri AI advisor
Phase 13  FX, live payments, shipping matrix
Phase 14  Hardening, admin chrome, full QA
```

```
1 → 2 → 3 → 4 → 5 → 6 → 7
         ↘ 8 (email/CRM; can overlap after 6)
              ↘ 9 (product types; after 7 cart model)
                   ↘ 10 (provenance; after 4 PDP)
                        ↘ 11 (tools; after 2 merchandising + 4)
                             ↘ 12 (AI; after 11 DNA optional)
                                  ↘ 13 (money; after 7)
                                       → 14
```

P001–P009 apply in every phase.

---

## Phase 1 — Design system, global chrome, site settings, dark mode

**Status:** Implemented 4 December 2026 against verified tests, lint, production `next build`, and 1440 / 768 / 390 browser checks. Growing-IA leaves (workshops, 3D gallery tab, remaining mega columns) wait for their phases. Contact/social stay empty until an admin saves real values.

**Scope:** Make every current route sit in the prototype shell. Add the settings CMS the chrome needs. Implement dark mode.

**Feature IDs:** F001, F002, F004, F005, F006, F007, F008, F009, F010, F011, F012, F013, F104, F105, F106, F110, F114, F116, F118, F123  
P001 (must keep working), P008.

**Prototype:** `:root`, `html.nz-dark`, `.ann`, `.util`, `.mast`, `MENU`, `#menuD`, `.bnav`, `buildFoot()`, search overlay, toast, `notFound()`, reduced-motion.

**Likely files:** `frontend/app/layout.js`, `globals.css`, `site-header.js`, `desktop-mega-nav.js`, `header-search.js`, `site-footer.js`, `site-bottom-nav.js`, `mobile-nav.js`, `brand-logo.js`, `not-found.js`, `storefront-nav.js`, admin settings page, `backend/src/db/schema/app-settings.schema.js`, settings service/routes/validators, tests.

**API / database:**

- Extend `app_settings` (or equivalent JSON keys) for: announcement lines, contact email/phone/studio, hours, social URLs, optional mega featured artwork UUID.
- Public `GET /settings/site` (no secrets).
- Admin GET/PUT those keys with audit.
- Reuse: `GET /auth/me`, cart/wishlist counts, categories, collections, artists, `GET /enquiry/whatsapp`.

**Admin:** Site settings form (contact, social, hours, announcement, featured mega artwork picker).

**Integrations:** None new. Fonts already loaded.

**Dependencies:** Uncommitted Phase 0–3 chrome. Real contact/social values (U012, U013) — empty fields omitted, never prototype placeholders.

**Do not in this phase:** FX selector logic, 3D gallery route (tab can link once Phase 11 ships; until then omit that one tab or point to `/explore` only if you reject a dead tab — **preferred:** add the tab when `/gallery` exists in Phase 11), workshops util link until `/workshops` exists, live payment badges.

**Acceptance:**

- Tokens match prototype (white paper, plum, gold, Cormorant/Jost, 180/280/400ms, 1000px / 600px).
- Dark mode toggles and persists; no flash of wrong theme; images remain legible.
- Header/util/mega/footer/mobile/bottom nav match prototype structure for **destinations that exist**.
- Every visible link 200s. Legal `/privacy` `/terms` `/contact` unchanged.
- Bag/wish counts from **server** cart/wishlist when authenticated.
- WhatsApp float still uses admin number, above bottom nav.
- 404 restyled. Breadcrumbs on shop/PDP/article where those pages already exist.
- Toasts only for real API results (can land the primitive here).
- ESLint, production `next build`, focused + full frontend tests, backend settings tests.
- Desktop ~1440, tablet 768, mobile 390.

**Tests:** Shell tests updated (they currently forbid prototype fake links — keep forbidding **placeholder phone and sample IDs**; allow new real routes as they appear). Dark-mode tests. Settings API tests. Reduced-motion still green.

**Risks:** Mega density vs empty catalogue. Do not print `+91 98100 00000`. Conflict with current shell tests that encode “hide unsupported leaves”.

**Definition of done:** Chrome is the prototype shell on all existing routes. Site settings readable by the storefront. Dark mode ships. No new product lines yet.

**Verification (4 December 2026):** Frontend tests 363/363; backend tests 227/227 including site-settings 7/7; ESLint 0 errors (2 pre-existing warnings); `next build` compiled; browser checked at 1440, 768 and 390. No commit, push, deploy, reset or stash.

---

## Phase 2 — Catalogue merchandising + complete shop

**Scope:** Data model + APIs + admin fields + `/explore` matching `shop()`.

**Feature IDs:** F020, F023, F026, F028, F034, F035, F036, F037, F038, F039, F040 (homepage rows may wait for Phase 3), U021, U023.

**Prototype:** `shop()`, `applyF()`, `#filt`, chips, sort, hash presets, cards, `BUD`, `ROOMS`, `THEMES`, `COLS`.

**Likely files:** artwork schema + validators + `artwork.service.js` `listArtworks`, explore page/filters/query, `ArtworkCard`, admin artwork edit, migrations, backend `artwork-list` tests, `explore-filters.test.mjs`.

**API / database:**

- Artwork merchandising: rooms[], colour tags, theme tags, origin/state, `readyToShip` boolean (or equivalent tag tables).
- `GET /artworks` adds: `sort`, `room`, `colour`/`color`, `theme`, `ready`, `isNew` (derived or flag), `origin`/`state`, multi-category.
- Configurable budget bands in `app_settings` (seed four prototype bands).
- Recommended sort: purchasable/ready first then `createdAt DESC` (document the rule in code).

**Admin:** Fields on artwork (and optional category region/state on categories if origin is category-level). Budget-band editor.

**Integrations:** None.

**Dependencies:** Phase 1 chrome. Existing FILTER_KEYS must remain valid (back-compat query strings).

**Acceptance:** Explore visual match to `shop()` at 1440/768/390. Deep links for every supported facet. Empty taxonomy honest. Add-to-bag on card uses **auth 1-of-1** APIs (redirect to login if signed out). No SVG art. No client-only sort of one page. Full test suites + build.

**Tests:** Filter matrix, sort SQL order, paise bands, pagination totals, card fit tests preserved, explore URL round-trip.

**Risks:** Multi-category joins/distinct counts. Do not break collection `displayOrder`. Do not map Ready to a guess.

**Definition of done:** Prototype shop IA runs on live catalogue fields. Admin can populate those fields.

---

## Phase 3 — Complete homepage

**Scope:** Implement `home()` section order and layout, bound to live APIs.

**Feature IDs:** F014, F015, F016, F017, F018, F019, F021, F022, F024 (teaser), F025, F027, F029 (teaser), F030, F031, F032 (band; POST in Phase 8), F033, plus bands enabled by Phase 2 (F020, F023, F026, F028).

**Prototype:** entire `home()` (hero through promise).

**Likely files:** `(salon)/page.js`, homepage-*, hero settings schema/admin, tests.

**API / database:** Homepage hero → `slides[]` (up to 4) with image, kicker, heading, copy, CTA href to live routes. **F014 shipped 10 December 2026** on existing `homepage_hero` JSONB (no `hero_slides` table): dual-read/write, public enabled-only payload, fallback `/images/hero-salon.webp`. Optional curator quote field remains later. Continue-browsing can be local UUID list + `GET /artworks/:id` in this phase; account-scoped history in Phase 11.

**Admin:** Multi-slide hero editor on `/admin/settings` is live. Keep featured artist + FAQ editors.

**Dependencies:** Phase 2 merchandising for themes/shade/state/budget. Workshops/homes/tools tiles link to routes that may still be empty until later phases — use honest empty or link only when the route exists **if** those routes are created as thin pages here. **Preferred:** create thin Next.js pages for `/handmade`, `/advisory`, `/homes`, `/workshops`, `/planner`, `/dna`, `/gallery`, `/verify` as layout-complete empty states so homepage tiles do not 404. Fill them in later phases.

**Acceptance:** Section order matches prototype (+ FAQ after promise or as designed). Real photographs only. No invented curator quote unless CMS-provided. Newsletter **visual** only until Phase 8 (form disabled or posts later). Three viewports. Homepage tests + full suite + build.

**Risks:** Empty live categories omit artform band (valid). Thin pages must not claim workshops that cannot be booked.

**Definition of done:** Homepage is prototype-complete in composition. Data-poor bands omit honestly and light up when later phases publish rows.

---

## Phase 4 — Artwork PDP + preserved AR

**Scope:** Salon PDP matching `product()` chrome around **real** images, cart/wish, WhatsApp, and existing AR/size-guide.

**Feature IDs:** F041, F042, F043, F044, F046, F047, F050, F056, F057, F058, F088, F089 (native snapshot if size-guide allows), F117.  
Preserve P004, P005.

**Park inside this page until later phases (still linked, not deleted):** F045 frames, F048 TTS, F049 compare, F051/F099 guided look, F052 cert, F053 offer, F054 48h, F055 AI, F059 journey, F060–F062 looking toys. CTAs may show and route to forthcoming URLs or WhatsApp **only if** the destination exists; otherwise implement the CTA when that phase lands — do not fake success.

**Prototype:** `product()` stage, thumbs, tools row, specs, related.

**Likely files:** `artwork/[id]/page.js`, `artwork-gallery.js`, lightbox, `ArViewer`, `ArtworkArPanel`, `ArtworkSizeGuide`, `collection-actions.js`, related loader.

**API / database:** Reuse `GET /artworks/:id`, `listArtworks` for related (artistId/categoryId/theme). Magnifier/lightbox are frontend on existing images. No invented SHIP table.

**Admin:** None required beyond existing media. Optional “ideal wall” copy field if you want F057 ideal wall without guessing.

**Acceptance:** UUID 404. Sold/unavailable honest. AR tests green. Image `object-contain` preserved. Share canonical URL. Related row real works only. No frame %, no qty, no fake cert number, no fake ETA. Three viewports. Full tests + build. Admin AR generate/publish still works.

**Risks:** Replacing AR with CSS camera. Cropping hover. Mobile gallery icon-only overlay must remain usable.

**Definition of done:** PDP looks like the prototype salon. Wall product is still WebXR/USDZ/size-guide.

---

## Phase 5 — Artists, artforms, collections, journal

**Scope:** Directory pages matching prototype templates, with extra artist/category fields.

**Feature IDs:** F021 (row pattern if not done), F063, F064, F065, F066, F067, F068, F040 editorial rows.

**Prototype:** `artists()`, `artist()`, `artforms()`, collection tiles, `journal()` listing (production articles are **real markdown**, not “coming soon”).

**API / database:**

- Public `GET /artists?q=&location=&style=` (today public list has no `q`).
- `artists.verifiedAt`, `yearsActive`, `awards` jsonb (or text).
- `categories.region`, `state`, `materials`, optional GI copy.
- `/artforms` page from categories.

**Admin:** Artist verified + awards + years. Category region fields.

**Acceptance:** Slug/UUID compatibility. Verified badge only when `verifiedAt` set. Journal renders markdown bodies. No sample artist names. Three viewports. Tests + build.

**Risks:** Public artist search pagination vs client filter. Do not 404 old `/artists/{slug}`.

**Definition of done:** Artist/artform/collection/journal IA matches prototype and is CMS-backed.

---

## Phase 6 — House pages, handmade, collector homes, advisory/business surfaces

**Scope:** Brand and lookbook pages. Forms may be visual until Phase 8 POST.

**Feature IDs:** F069, F070, F074 (page), F075, F076 (page), F114 restyle, P008.

**Prototype:** `about()`, `handmade()`, `homes()`, `advisory()`, `business()`.

**API / database:** `lookbook_homes` (photo, caption, artwork IDs, display order). About copy from CMS or curated MD — **must not contradict `/terms`**.

**Admin:** Lookbook CRUD. Optional about/handmade markdown settings.

**Acceptance:** `/about` Art Nzuri story aligned with legal. Handmade slider labelled illustration, not scientific proof. Homes use **photographs**, not SVG `room()`. Advisory/business pages exist; submit in Phase 8. Contact uses admin WhatsApp. Three viewports.

**Risks:** Prototype 7-day returns / worldwide customs. Legal pages win until you supply new copy.

**Definition of done:** All house screens exist and match prototype layout with real or empty CMS content.

---

## Phase 7 — Cart, wishlist, checkout, account, login

**Scope:** Prototype bag UX on **server** commerce. Keep reservation semantics.

**Feature IDs:** F079, F080, F081, F083 (note/flag only until Phase 9 SKU), F084, F115. Preserve P003.

**Prototype:** `#bagD`, `#cart` three-step visual, `#wishlist`, sign-in modal visual.

**API / database:** Reuse cart, wishlist, addresses, checkout, orders, `/auth/me`. Optional order note `whiteGloveRequested`. **No qty on artworks. No localStorage bag. No “payment complete”.**

**Admin:** Unchanged order tools.

**Acceptance:** Unauthenticated checkout still blocked. Qty 1 copy. 15-minute hold copy honest. Bag drawer reads `GET /cart`. Login is real Supabase. Three viewports. Commerce tests + AR/admin smoke.

**Risks:** Prototype payment step. Do not enable Razorpay here.

**Definition of done:** Commerce chrome matches prototype; backend behaviour unchanged except optional note field.

---

## Phase 8 — Concierge CRM + live email

**Scope:** Forms persist and notify. Wire email adapter; sending live requires your API key.

**Feature IDs:** F032, F053, F054, F074, F076, F103, F119.

**API / database:**

- `newsletter_subscribers` (email, confirmedAt, token) + double opt-in.
- `leads` (kind: advisory | business | viewing_enquiry, payload jsonb, status).
- `offers` (artworkId, userId, amountPaise, message, status).
- `artwork_holds` 48h **distinct** from `inventory_reservations`.
- Admin lists + status transitions.
- Email adapter interface already exists (`notification.service.js`); add Resend/SendGrid adapter. Default remains mock until env is set.

**Admin:** Subscribers, leads, offers, holds queues.

**Integrations:** Resend or SendGrid (approval + key). WhatsApp still available.

**Acceptance:** Newsletter stores + sends confirm email when provider configured; otherwise 503/honest “not configured”. Advisory/business POST authenticated-or-guest with rate limit. Offer requires auth. 48h hold locks inventory **without** claiming checkout reservation. No toast-only success. Tests for validation, rate limit, admin, adapter mock+live flag.

**Risks:** Name collision with checkout reservations. Spam. PII.

**Definition of done:** No remaining toast-only concierge form from the prototype set above.

---

## Phase 9 — Workshops, gifts, viewing, commissions, frames

**Scope:** New product types and bookings. Paid capture may still be reservation-like until Phase 13.

**Feature IDs:** F029, F045, F077, F078, F083, F101, F102, F122, U002, U005, U015, U016, U020.

**API / database (indicative):**

- `workshops`, `workshop_sessions`, `workshop_bookings` (capacity).
- `gift_cards`, `gift_card_redemptions` (expiry).
- `viewing_slots`, `viewing_bookings` (timezone IST, modes).
- `commissions` (artistId, brief, status, quotes).
- `frame_skus` + cart line option for artwork+frame without double-selling the painting.
- Cart/order line **product type** expansion. Originals remain unique artwork lines with qty 1.

**Admin:** Full CRUD + booking calendars + commission board.

**Integrations:** First-party slots (no Google required). Email from Phase 8. Payments in Phase 13; until then enrol/reserve like artwork checkout (`pending_payment` or a booking_pending status) with **honest copy**.

**Acceptance:** `/workshops`, `/gifting`, `/viewing`, `/studio` are real. Capacity enforced. Gift codes unique. Frame option cannot sell a sold original. 1-of-1 artwork cart unbroken. Tests for capacity, expiry, inventory, cart types.

**Risks:** Cart schema is the hardest migration in the project. Feature-flag dual-write if needed.

**Definition of done:** New product lines bookable/purchasable under existing reservation honesty, or paid if Phase 13 already enabled.

---

## Phase 10 — Certificates, verify, QR, ledger, signed URLs

**Scope:** Public provenance without leaking private files.

**Feature IDs:** F016 destinations, F052, F071, F072, F073, F111, F121. Preserve private `artwork_media`.

**API / database:**

- Public certificate number (unique, non-enumerable-friendly).
- `GET /certificates/verify?number=` rate-limited; returns authenticity payload **without** private storage paths.
- Signed URL issuance for owners/admins only.
- `provenance_events` append-only, server-hashed. Admin append on publish/sale. **No client tamper control.**

**Admin:** Issue/revoke certificate; view chain.

**Integrations:** QR library (new package approval).

**Acceptance:** Verify unknown number → not found, no leak. Owner can view/download cert. QR opens production `/verify`. Tests for enumeration, access control, hash stability.

**Risks:** Accidental public bucket. Prototype tamper UI must never ship.

**Definition of done:** Certificate and verify flows are real and safe.

---

## Phase 11 — Collector tools

**Scope:** Compare, planner, DNA, colour match, Art Finder, 3D gallery, looking tools, story, journey, continue-browsing persistence.

**Feature IDs:** F016 remaining, F017 remaining, F018/F107, F043 if not in 4, F048, F049, F051, F059, F060, F061, F062, F086, F087, F089, F090, F091, F092, F093, F098, F099, F100, F009 gallery tab.

**API / database:** comparison sets (user), planner_plans, dna_profiles, exhibitions + placements, story_beats, artwork_hotspots, journey_events. Colour tags already from Phase 2.

**Admin:** Exhibition rooms, story beats, hotspots, journey media, DNA cards.

**Integrations:** Web Audio, SpeechSynthesis, DeviceOrientation (browser). Optional CDN tiles.

**Acceptance:** `/compare`, `/planner`, `/dna`, `/gallery`, story/journey/hotspots work on **real artworks**. 3D gallery is CMS rooms + photos, not AR replacement. Bottom nav 3D tab enabled. Reduced-motion/sound-off respected. Tests for max-3 compare, planner dimensions, DNA persistence, exhibition access.

**Risks:** Over-claiming raking light as conservation science. Label lighting tools as visualisation.

**Definition of done:** Experiential prototype screens are production features with CMS content.

---

## Phase 12 — Nzuri AI advisor

**Scope:** Catalogue-grounded advisor replacing Claude artifact + keyword toy.

**Feature IDs:** F055, F094, F095, F096, F097 (native downloads only).

**API / database:** `POST /ai/advisor` authenticated + strict rate limit. Server calls Anthropic with a **catalogue snapshot** (ids, titles, artists, prices, tags). Persist threads optional. Room photo optional (vision) behind a flag.

**Admin:** Disable switch, usage metrics.

**Integrations:** `ANTHROPIC_API_KEY` server-only. Browser speech progressive enhancement.

**Acceptance:** Never invent an artwork id. Disclose fallibility. Keyword fallback if key missing (honest). No `window.claude`. Tests for grounding, rate limit, auth, prompt injection basics.

**Risks:** Cost, hallucination, PII in photos.

**Definition of done:** Ask Nzuri AI is a real, safe, server-backed product.

---

## Phase 13 — FX, live payments, shipping matrix

**Scope:** Honest money.

**Feature IDs:** F003, F057 shipping, F112, F113, F120. Extends P003.

**API / database:** `exchange_rates` cache job. Shipping matrix (region → ETA copy, not fake guarantees). Enable existing Razorpay initiate + webhook with keys. Payment badges from enabled methods only.

**Admin:** Shipping copy, FX refresh, payment-enabled flag.

**Integrations:** FX API, Razorpay live keys + webhook. Stripe only if you approve.

**Acceptance:** Display FX ≠ charge currency unless policy says so. Checkout still 1-of-1. Webhook idempotent. Failed payment does not fake success. Tests for webhook signatures, FX stale fallback, badge gating.

**Risks:** PCI, ops, duties/tax (keep tax 0 until you define it).

**Definition of done:** Collectors can actually pay, or the UI still honestly says payment is disabled if keys are absent.

---

## Phase 14 — Hardening, admin chrome, full QA

**Scope:** Admin Art Nzuri chrome (P001 visual), leftover F106 polish, motion pass, accessibility, empty/error, cross-route regression, optional analytics **only if you ask**.

**Feature IDs:** Remaining visual debt, P001 restyle, P007/P008 confirmation, any leftover F012/F013 gaps.

**Acceptance:** Full frontend + backend suites green. ESLint. Production builds. Desktop/tablet/mobile evidence for every public route. Admin, cart, checkout, AR, wishlist, certificates, workshops smoke. No Maison d’Art in public chrome. `design-reference/` untouched. Inventory and playbook tracker updated with evidence.

**Definition of done for the programme:** See playbook §8 as amended in the audit: every prototype feature is a production feature, powered by real backend, with tests and browser evidence.

---

## Testing requirements (every phase)

- Focused tests for files touched, then full `frontend` suite and relevant `backend` tests.
- ESLint; production `next build` (and backend test run when APIs change).
- Browser pass: desktop ~1440, tablet 768, mobile 390; empty/error; auth vs guest.
- Smoke AR, checkout, wishlist, admin after any chrome/PDP/commerce/schema phase.
- Never assert prototype sample names (`Meera Joshi`, `pichwai-2`) against production.
- Do not weaken 1-of-1, auth cart, or private-media tests.

---

## File-path cheat sheet

| Area | Primary paths |
|---|---|
| Tokens / chrome | `frontend/app/layout.js`, `globals.css`, `components/site-*.js`, `storefront-nav.js` |
| Home | `frontend/app/(gallery)/(salon)/page.js`, `homepage-*.js` |
| Shop | `explore/`, `explore-query.js`, `ArtworkCard` |
| PDP | `artwork/[id]/page.js`, gallery, AR, size-guide |
| API client | `frontend/lib/api-client.js` — add methods only when Express routes exist |
| Schema | `backend/src/db/schema/*` |
| Routes | `backend/src/routes/index.js` and domain routers |
| Admin | `frontend/app/admin/**` |
| Tests | `frontend/tests/*.test.mjs`, `backend/tests/*.test.js` |

---

## Numeric report (reassessed)

| Bucket | Count |
|---|---|
| Prototype-derived features F001–F124 | **124** |
| Production preserve P001–P009 | **9** |
| Fully implemented (functional, verified) | **25 F + 9 P** |
| Partially implemented | **38 F** |
| Missing | **61 F** |
| Features needing new/extended APIs | **~70** |
| Features needing new/extended schema | **~55** |
| Features needing admin work | **~50** |
| Features needing external integrations | **~25** |

Exact IDs: see inventory §Status index and the audit §3.2.

---

## Suggested next approval

**Approve Phase 2** (catalogue merchandising + complete shop) next. Phase 1 chrome, dark mode, and site settings CMS are implemented.

Do not start old roadmap Phase 4. Do not begin Phase 2 in the same run as Phase 1.
