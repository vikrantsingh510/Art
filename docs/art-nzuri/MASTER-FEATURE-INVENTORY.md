# Art Nzuri — Master Feature Inventory

**Status:** Re-audited 4 December 2026 for **complete product migration**. Previous “omit / hide / defer because backend is missing” notes are **superseded**.  
**Sources:** `design-reference/art-nzuri/index.html` (master experience), `frontend/`, `backend/`, [PROTOTYPE-FIRST-MIGRATION-AUDIT.md](./PROTOTYPE-FIRST-MIGRATION-AUDIT.md), [IMPLEMENTATION-ROADMAP.md](./IMPLEMENTATION-ROADMAP.md).  
**Date:** 4 December 2026.

Every identifiable prototype feature has an inventory entry. Demo mechanics (localStorage, SVG art, toast forms, fake checkout, fake FX, client “ledger” tamper) are **not** the production implementation. The intended user experience **is** in scope, including new APIs, schema, admin, and integrations.

Production URLs to preserve: `/`, `/explore`, `/artwork/{uuid}`, `/collections`, `/collections/{uuid}`, `/artists`, `/artists/{slug}`, `/journal`, `/journal/{slug}`, `/about`, `/contact`, `/cart`, `/checkout`, `/account/*`, `/auth/login`, `/privacy`, `/terms`, `/admin/*`.

Do not use prototype sample IDs (`pichwai-2`, `Meera Joshi`) as production IDs.

---

## Strategy change (read first)

| Old inventory (frontend-only) | This inventory |
|---|---|
| Kind Demo / Priority P3 often meant “park forever” | Kind Demo describes the **prototype mechanic**. The **UX is still to be built** as Real |
| Priority P2 = later backend brief, maybe never | Priority = **phase sequence**, not deletion |
| “Hide mega leaves” | Leaves ship when their phase creates the route |
| Phase 0–3 marked Implemented / Verified | Reclassified **Partial** against `index.html` except the few functionally complete items below |

**Kind**

| Kind | Meaning |
|---|---|
| **Visual** | Layout, chrome, motion |
| **Real** | Live product behaviour |
| **Demo mechanic** | How the HTML fakes it — do not copy |
| **Hybrid** | Production already has a different real path that must be preserved and restyled |
| **Infra** | Platform capability required by several UX features |

**Classification** (multiple may apply)

| Tag | Meaning |
|---|---|
| **Verified** | Production behaviour exists and is tested |
| **Partial** | Some UI and/or API exists; incomplete vs prototype |
| **Missing** | No production path |
| **FE / BE / DB / Admin / Ext / Decision** | Remaining work types |

**Status** is not “file exists”. It is verified behaviour vs the intended production product.

---

## Count summary

| Set | Count |
|---|---|
| F001–F115 original prototype UX | 115 |
| F116–F124 additional identifiable requirements | 9 |
| **Prototype-derived features** | **124** |
| P001–P009 production preserve | 9 |
| **Tracked product rows** | **133** |
| U001–U025 decisions | 25 |

| Implementation (F) | Count | IDs |
|---|---|---|
| Verified functional | **26** | F001, F002, F004, F005, F006, F008, F010, F011, F012, F013, F014, F033, F046, F079, F081, F082 (1-of-1 constraint), F084, F104, F105, F106, F108, F109, F110, F114, F115, F116 |
| Partial | **37** | F007, F009, F015, F019, F021, F022, F025, F026, F027, F030, F031, F032, F034, F035, F036, F038, F039, F041, F042, F044, F047, F050, F056, F057, F058, F063, F064, F066, F067, F068, F069, F074, F080, F085, F088, F118, F123 |
| Missing | **61** | All other F001–F124 |

P001–P009 are **Verified** as systems; several also need FE restyle.

---

## Master matrix

Columns: **Ph** = implementation phase. **Class** = Verified / Partial / Missing plus remaining work.

### A. Brand and shell

| ID | Feature | Ph | Class | FE | BE | DB | Admin | Ext | Auth |
|---|---|---|---|---|---|---|---|---|---|
| F001 | Brand identity | 1 | Verified · FE | White paper, plum/gold, Cormorant/Jost | — | — | Copy later | Fonts (have) | Public |
| F002 | Dark mode | 1 | Verified · FE | `html.nz-dark`, `nz_theme` | Optional profile pref later | Optional `profiles.theme` later | Admin locked light | — | Public; persist local |
| F003 | Multi-currency display | 13 | Missing · FE · BE · DB · Ext · Decision | Util selector | Rate cache + format | `exchange_rates` | Refresh | FX API | Public display; charge INR until Decision |
| F004 | Announcement bar | 1 | Verified · FE · BE · Admin | Rotate / static from settings | `GET /settings/site` | `app_settings.site` | Editor | — | Public |
| F005 | Utility bar | 1 | Verified · FE | Advisor + INR slot; no workshops yet | — | — | — | — | Sign-in real |
| F006 | Masthead | 1 | Verified · FE | Logo, search, theme, live counts | Reuse cart/wish/me | — | — | — | Counts auth |
| F007 | Desktop mega | 1→14 | Partial · FE | Shop/Artists panels; remaining columns grow | Lists | — | Featured artwork F118 | — | Public |
| F008 | Mobile menu | 1 | Verified · FE | Drawer for live destinations | Same | — | — | — | Public |
| F009 | Bottom nav | 1+11 | Partial · FE | Home/Shop/Saved/Bag; 3D tab in Phase 11 | — | — | — | — | Public |
| F010 | Footer | 1 | Verified · FE · Admin | House footer; omit empty contact/social | Site settings | Settings | Contact/social | — | Public |
| F011 | Keyboard / overlays | 1 | Verified · FE | `/` Esc search overlay; no fake results | — | — | — | — | Public |
| F012 | Toasts | 1 | Verified · FE | Real cart/wishlist/settings results | — | — | — | — | — |
| F013 | Motion | 1 | Verified · FE | Prototype easing + reduced-motion | — | — | — | — | Public |
| F104 | WhatsApp concierge | 1 | Verified · FE restyle | Gold pill above bottom nav | Existing enquiry | Settings | Number | wa.me | Public |
| F105 | Social links | 1 | Verified · FE · Admin | Footer icons from settings; omit empty | Settings | Settings | URLs | Networks | Public; omit empty |
| F106 | 404 | 1 | Verified · FE | Restyle `not-found` | — | — | — | — | Public |
| F110 | Logo masters | 1 | Verified | Already in `public/brand/` | — | — | — | — | Public |
| F112 | Payment badges | 13 | Missing · FE · Decision | Enabled methods only | Payment flag | — | Flag | Razorpay | Public |
| F114 | Privacy / terms | 1 | Verified URLs · FE restyle | Footer + page restyle | Static | — | Copy | — | Public |
| F116 | Site settings CMS | 1 | Verified · FE · BE · Admin | Consume `GET /settings/site` | GET/PUT | `app_settings` key `site` | Form | — | Admin write |
| F118 | Mega featured artwork | 1 | Partial · FE · Admin | Panel when published UUID set | GET artwork | Settings UUID | Picker | — | Public |
| F123 | Breadcrumbs | 1 | Partial · FE | Shop, PDP, journal listing/article | — | — | — | — | Public |

### B. Home

| ID | Feature | Ph | Class | FE | BE | DB | Admin | Ext |
|---|---|---|---|---|---|---|---|---|
| F014 | Hero carousel | 3 | Verified · FE · BE · Admin | Up to 4 CMS photo slides, 7s autoplay | `GET /homepage/hero` slides[] + legacy aliases | `app_settings.homepage_hero` JSONB | Multi-slide editor on `/admin/settings` | — |
| F015 | Trust strip | 3 | Partial · FE | Prototype layout; honest copy | Optional CMS | Optional | Optional | — |
| F016 | Proof of the hand | 3+10+11 | Missing · FE | Band + real destinations | Per tool | Per tool | Per tool | — |
| F017 | Tools band | 3+11 | Missing · FE | Band | Per tool | — | — | — |
| F018 | Continue browsing | 3+11 | Missing · FE · BE opt | Recent row | Optional history | Optional | — | — |
| F019 | Curator’s choice | 3 | Partial · FE · Admin | Prototype layout | Featured artwork | Optional quote | Quote field | — |
| F020 | Themes | 2+3 | Missing · FE · BE · DB · Admin | Pills | `theme` query | Tags | Artwork themes | — |
| F021 | Master artists row | 3+5 | Partial · FE | Row + arrows | `GET /artists` | — | — | — |
| F022 | Artform tiles | 3+5 | Partial · FE | Tiles | Categories | Category fields Ph5 | Categories | — |
| F023 | Shop by shade | 2+3 | Missing · FE · BE · DB · Admin | Swatches | colour query | Tags | Artwork colour | — |
| F024 | Collector homes teaser | 3+6 | Missing · FE · BE · DB · Admin | Teaser | Lookbook list | `lookbook_homes` | CRUD | Photos |
| F025 | Advisory teaser | 3+6+8 | Partial · FE | Split layout | Lead POST Ph8 | Leads Ph8 | — | WhatsApp |
| F026 | Budget tiles | 2+3 | Partial · FE · Admin | 4 bands | Price query (have) | Settings bands | Band editor | — |
| F027 | Artist spotlight | 3 | Partial · FE | Prototype layout | Featured artist + artworks | — | Have | — |
| F028 | By state | 2+3 | Missing · FE · BE · DB · Admin | Tiles | origin query | Origin field | Field | — |
| F029 | Workshops teaser | 3+9 | Missing · FE · BE · DB · Admin | Cards | Workshop list | Workshops | CRUD | — |
| F030 | Collections home | 3 | Partial · FE | Tall tiles | `GET /collections` | — | Have | — |
| F031 | Journal teaser | 3 | Partial · FE | Prototype cards | `GET /blogs` | — | Have | — |
| F032 | Promise + newsletter UI | 3+8 | Partial · FE · BE · DB · Ext | Band + form | Subscribe API | Subscribers | List | Email |
| F033 | Homepage FAQ | — | Verified | Keep accordion | Have | Have | Have | — |

### C. Shop

| ID | Feature | Ph | Class | FE | BE | DB | Admin |
|---|---|---|---|---|---|---|---|
| F034 | Shop listing | 2 | Partial · FE | `shop()` chrome | `GET /artworks` | — | — |
| F035 | Filters | 2 | Partial · FE · BE · DB · Admin | Full facets | New query keys | Merch fields | Artwork fields |
| F036 | Presets / deep links | 2 | Partial · FE · BE | Search params | Same | Same | — |
| F037 | Sort | 2 | Missing · FE · BE | Dropdown | `sort=` | Indexes | — |
| F038 | Chips + drawer | 2 | Partial · FE | Visual match | Query string | — | — |
| F039 | Artwork card | 2 | Partial · FE | Ready/New, compare, add | Flags + cart | Flags | Flags |
| F040 | Row arrows | 3+5 | Missing · FE | Editorial rows | — | — | — |
| F124 | Instant search overlay | 2 | Missing · FE · BE | Debounced overlay | Artwork `q` + public artist `q` | Artist public `q` | — |

### D. Artwork PDP and looking

| ID | Feature | Ph | Class | FE | BE | DB | Admin | Ext |
|---|---|---|---|---|---|---|---|---|
| F041 | PDP shell | 4 | Partial · FE | Salon two-column | `GET /artworks/:id` | — | — | — |
| F042 | Thumbs | 4 | Partial · FE | Real images; rooms not primary | Images | — | Uploads | — |
| F043 | Magnifier | 4 | Missing · FE | Desktop hover | High-res images | — | — | Optional CDN |
| F044 | Deep zoom lightbox | 4 | Partial · FE | Enhance existing | Images | — | — | Optional tiles |
| F045 | Framing SKUs | 9 | Missing · FE · BE · DB · Admin · Decision | Options | Line option | `frame_skus` + cart type | CRUD | — |
| F046 | Add / save | — | Verified | Restyle buttons | Cart/wish | Have | — | — |
| F047 | View on wall | 4 | Partial · Hybrid | Restyle around **WebXR/USDZ** | AR pipeline | Previews | AR generate | Camera/HTTPS |
| F048 | Listen / TTS | 11 | Missing · FE | Web Speech | `story` field | Optional audio | Optional | Speech API |
| F049 | Compare from PDP | 11 | Missing · FE · BE | CTA | Compare set | Table | — | — |
| F050 | Share | 4 | Partial · FE | Clipboard / Web Share | Canonical URL | — | — | — |
| F051 | Guided look | 11 | Missing · FE · BE · DB · Admin | Overlay | Hotspots | `artwork_hotspots` | Editor | Optional TTS |
| F052 | Certificate CTA | 10 | Missing · FE · BE · DB · Admin | CTA | Public cert id | Columns + events | Issue | — |
| F053 | Make an offer | 8 | Missing · FE · BE · DB · Admin · Ext | Modal | POST offer | `offers` | Queue | Email |
| F054 | Reserve 48h | 8 | Missing · FE · BE · DB · Admin · Decision | Modal | Hold API | `artwork_holds` ≠ checkout TTL | Queue | — |
| F055 | Ask AI about work | 12 | Missing · FE · BE · Ext | Seed chat | Advisor API | Optional threads | Kill switch | Anthropic |
| F056 | Live video CTA | 4+9 | Partial · FE | WhatsApp now; book Ph9 | Viewing Ph9 | Slots Ph9 | Calendar | Optional Meet |
| F057 | Specs / ship / care | 4+13 | Partial · FE · BE · DB | Real fields; honest ship | Shipping matrix Ph13 | Matrix | Editor | Optional duties |
| F058 | Related works | 4 | Partial · FE · BE | Row | list by artist/category/theme | — | — | — |
| F059 | Studio journey | 11 | Missing · FE · BE · DB · Admin | Timeline | Media stages | `journey_events` | Editor | — |
| F060 | Signs of the hand | 11 | Missing · FE · BE · DB · Admin | Hotspots on photo | JSON | Hotspots | Editor | — |
| F061 | Raking light | 11 | Missing · FE | Visualisation label | Optional media | Optional | Optional video | DeviceOrientation |
| F062 | Time-of-day | 11 | Missing · FE | CSS preview labelled | — | — | — | — |
| F088 | Camera / photo overlay | 4 | Partial · Hybrid | Keep size-guide | Have | Previews | — | getUserMedia |
| F089 | Wall snapshot | 4+11 | Missing · FE | Native download | — | — | — | — |
| F117 | PDP authenticity chips | 4 | Missing · FE | Handmade / signed / cert / ledger chips | Cert when Ph10 | — | — | — |

### E. Artists, artforms, collections, journal

| ID | Feature | Ph | Class | FE | BE | DB | Admin |
|---|---|---|---|---|---|---|---|
| F063 | Artists index + search | 5 | Partial · FE · BE | Search/filter | Public `q`, location, style | — | Have CRUD |
| F064 | Artist profile | 5 | Partial · FE · BE · DB | Prototype layout | Have GET slug | years/awards | Fields |
| F065 | Verified badge | 5 | Missing · FE · BE · DB · Admin | Badge + dialog | Flag | `verifiedAt` | Toggle |
| F066 | Artforms directory | 5 | Partial · FE · BE · DB · Admin | `/artforms` | Categories | region/state/GI | Fields |
| F067 | Collections | 5 | Partial · FE | Restyle | Have | Have | Have |
| F068 | Journal | 5 | Partial · FE | Restyle; **real markdown** | Have | Have | Have |

### F. House, commerce-adjacent, new lines

| ID | Feature | Ph | Class | FE | BE | DB | Admin | Ext |
|---|---|---|---|---|---|---|---|---|
| F069 | About | 6 | Partial · FE · Decision | Restyle; legal-aligned | Optional CMS | Optional | Copy | — |
| F070 | Original vs print | 6 | Missing · FE | `/handmade` labelled | — | — | Optional | — |
| F071 | Verify certificate | 10 | Missing · FE · BE · DB · Admin | `/verify` | Public GET | Cert numbers | Issue | Rate limit |
| F072 | Certificate page | 10 | Missing · FE · BE · DB · Admin · Ext | Printable | Payload | Events | Issue | QR lib |
| F073 | Provenance ledger | 10 | Missing · FE · BE · DB · Admin · Decision | Display chain | Append-only | `provenance_events` | Append | Optional anchor |
| F074 | Advisory form | 6+8 | Partial · FE · BE · DB · Admin · Ext | Page Ph6 POST Ph8 | Leads | `leads` | Queue | Email |
| F075 | Collector homes | 6 | Missing · FE · BE · DB · Admin | `/homes` photos | List/get | Lookbook | CRUD | Photography |
| F076 | Business / trade | 6+8 | Missing · FE · BE · DB · Admin · Ext | `/business` | Leads kind=business | `leads` | Queue | Email |
| F077 | Workshops | 9 | Missing · FE · BE · DB · Admin · Ext | `/workshops` | Bookings | Workshops | CRUD | Calendar/pay |
| F078 | Gift cards | 9 | Missing · FE · BE · DB · Admin · Ext · Decision | `/gifting` | Issue/redeem | Gift tables | CRUD | Pay + email |
| F079 | Wishlist page | 7 | Verified · FE restyle | Restyle | Have | Have | — | Auth |
| F107 | Recent persistence | 11 | Missing · FE · BE opt | See F018 | Optional | Optional | — | Privacy |

### G. Cart, checkout, auth

| ID | Feature | Ph | Class | FE | BE | DB | Admin | Ext |
|---|---|---|---|---|---|---|---|---|
| F080 | Bag drawer | 7 | Partial · FE | Drawer from `GET /cart` | Have | Have | — | Auth |
| F081 | Checkout | 7+13 | Verified reservation · FE restyle · Ext later | Restyle; no fake paid | Have; capture Ph13 | Have | Orders | Razorpay Ph13 |
| F082 | Qty on originals | — | Verified constraint | **Never** on artworks | No qty column | Keep | — | — |
| F083 | White-glove | 7+9 | Missing · FE · BE · DB · Admin | Checkbox / note | Flag then SKU | Order field / SKU | Ops | — |
| F084 | Sign in | 7 | Verified · FE restyle | Restyle `/auth/login` | Supabase | Profiles | — | Supabase |
| F085 | Search overlay | 2 | Partial · FE · BE | Visual + instant | Artist public `q` | — | — | Optional Algolia later |
| F115 | Account | 7 | Verified · FE restyle | Restyle `/account/*` | me, addresses, orders | Have | — | Auth |
| F120 | Live payment capture | 13 | Missing · BE · Ext · Decision | Checkout pay UI | Enable existing initiate/webhook | Payments have | Flag | Razorpay keys |
| F122 | Cart product types | 9 | Missing · BE · DB · Admin | Mixed bag | Line type | Cart/order items | — | — |

### H. Experiential

| ID | Feature | Ph | Class | FE | BE | DB | Admin | Ext |
|---|---|---|---|---|---|---|---|---|
| F086 | Compare | 11 | Missing · FE · BE · DB | Tray + `/compare` | Sets or GET-by-ids | Optional table | — | Auth opt |
| F087 | 3D gallery | 11 | Missing · FE · BE · DB · Admin | `/gallery` | Exhibitions | Rooms + placements | Editor | Optional WebGL |
| F090 | Match my room | 11 | Missing · FE · BE | Palette → results | Colour filter | Tags Ph2 | Tags | Canvas |
| F091 | Art Finder quiz | 11 | Missing · FE · BE | Quiz | Scoring query | Mood/room tags | Tags | — |
| F092 | Wall planner | 11 | Missing · FE · BE · DB | `/planner` | Saved plans | `planner_plans` | — | Auth opt |
| F093 | Art DNA | 11 | Missing · FE · BE · DB | `/dna` | Profile + recs | `dna_profiles` | Cards | Optional AI |
| F094 | AI advisor | 12 | Missing · FE · BE · Ext | Drawer | Server Anthropic | Optional threads | Kill switch | Anthropic |
| F095 | Voice input | 12 | Missing · FE | Mic | — | — | — | SpeechRecognition |
| F096 | Speak replies | 12 | Missing · FE | TTS | — | — | — | SpeechSynthesis |
| F097 | Downloads | 10+11 | Missing · FE | Native `<a download>` | — | — | — | **Not** Claude |
| F098 | Sonic gallery | 11 | Missing · FE | Web Audio mute | — | — | — | — |
| F099 | Guided look shell | 11 | Missing · FE | See F051 | Hotspots | Have | Have | — |
| F100 | Inside a masterpiece | 11 | Missing · FE · BE · DB · Admin | Scrollytelling | Beats | `story_beats` | Editor | — |
| F101 | Commission studio | 9 | Missing · FE · BE · DB · Admin · Ext | `/studio` | Commissions | Table | Board | Email; AI opt |
| F102 | Viewing booking | 9 | Missing · FE · BE · DB · Admin · Ext | `/viewing` | Slots/book | Tables | Calendar | Optional Meet |
| F103 | Newsletter | 8 | Missing · See F032 | Form | Subscribe | Subscribers | List | Email |
| F111 | Certificate QR | 10 | Missing · FE · Ext | Render | Canonical URL | — | — | QR package |
| F113 | Shipping estimator | 13 | Missing · FE · BE · DB · Admin | Selector | Matrix | Table/settings | Editor | — |
| F119 | Live email delivery | 8 | Missing · BE · Ext · Admin | — | Adapter | Outbox have | — | Resend/SendGrid |
| F121 | Signed private media | 10 | Missing · BE · DB | Owner download | Sign URL | Paths have | — | Supabase sign |

### I. Never as catalogue

| ID | Feature | Ph | Class | Notes |
|---|---|---|---|---|
| F108 | SVG generated art | — | Verified (not used) | Production photographs only. Logo SVGs **are** brand (F110) |
| F109 | In-file sample catalogue | — | Verified (not used) | CMS/admin catalogue only |

---

## Production preserve (must keep)

| ID | Feature | Ph | Class | Notes |
|---|---|---|---|---|
| P001 | Admin CMS | 14 visual | Verified · FE later | Artworks, artists, collections, blogs, orders, customers, homepage, WhatsApp, AR. Keep working every phase |
| P002 | Supabase auth + RLS | all | Verified | Never expose service role |
| P003 | Reservation checkout | 7 restyle · 13 capture | Verified | 900s hold; no fake paid |
| P004 | WebXR + USDZ + size-guide | 4 restyle | Verified | Do not replace with CSS wall |
| P005 | Upload constraints / retry | all | Verified | Keep |
| P006 | Collection cover cache bust | all | Verified | Keep |
| P007 | Homepage FAQ | 3 keep | Verified | Extra band vs prototype |
| P008 | Legal pages | 6 restyle | Verified | Separate from About |
| P009 | `/dev/ar-poc` | all | Verified | Not in public nav |

---

## Detailed feature notes (production facts)

Use the matrix for phase/class. These notes record **verified production facts** and **intended production design**. They replace old “omit until backend” language.

### F001 Brand

Production has Cormorant/Jost, plum/gold, emblem favicon, `public/brand/*`, white paper `#ffffff`, and `html.nz-dark`. CSS font variables remain internally named Playfair/Manrope while loading Cormorant/Jost. **Phase 1 verified.**

### F002 Dark mode

Prototype: `#themeB`, `setTheme()`, `nz_theme`. Production: `html.nz-dark`, `localStorage` key `nz_theme`, masthead toggle, bootstrap script (skips `/admin`), admin theme lock. Optional profile column is later. **Phase 1 verified.**

### F003 FX

Prototype: 12 codes, **fixed** rates. Production: `artworks.currency` default INR, `pricePaise` INR paise, no FX. **Implement display** in Phase 13 with a real rate source. Checkout stays INR until Decision.

### F004–F013 Chrome

Announcement, util, masthead, mobile drawer, footer, search overlay, toasts, and dark mode shipped in Phase 1. Mega is Shop/Artists panels plus Journal/About (growing IA). Bottom nav is Home/Shop/Saved/Bag; 3D tab waits for Phase 11. Footer legal URLs remain `/privacy` `/terms` `/contact`. Empty site settings omit contact/social/announcements.

Destinations that do not yet exist are added when their phase creates the route — **not removed from this inventory**.

### F014 Hero

CMS carousel on `app_settings.homepage_hero` JSONB (`slides[]` up to 4). Dual-read of legacy `{storagePath, altText}` synthesizes one slide with the current salon copy. Dual-write mirrors the first enabled slide into those aliases. Public `GET /homepage/hero` returns enabled slides only, plus fallback `/images/hero-salon.webp` and seed copy when none are enabled. Admin editor lives on `/admin/settings`. Storefront is one photograph per slide (not the prototype SVG wall), with 7s autoplay, dots, prev/next, reduced-motion, and live CTA allowlist.

### F015–F033 Home bands

Trust, curator, artists, categories, 3 budget bands, collections, journal teaser, advisory→contact, FAQ exist as **adapted** homepage (Phase 2 historical). CMS 4-slide photo hero is live (F014). Missing vs `home()`: proof-of-hand, tools, continue, themes, shade, homes, state, workshops, promise/newsletter, row/arrow density, section **order**.

**Phase 3** composes all bands. Data for themes/shade/state comes from Phase 2. Workshops/homes/tools fill as those APIs ship.

Newsletter POST is Phase 8 (F032/F103/F119). Do not toast a fake signup.

### F034–F040 Shop

Explore has sidebar, chips, drawer, FILTER_KEYS, 3 `PRICE_BANDS`, 356 frontend tests. **Not** `shop()`: no room/colour/theme/ready/new/state/multi-artform/sort; cards lack compare/add/Ready-New.

`listArtworks` order is `createdAt DESC` (collection `displayOrder` when `collectionId` set). `featured=true` filters `isFeatured`; `featured=false` is a no-op.

**Phase 2** adds merchandising schema + `sort` + Explore visual match. Budget bands become the prototype four, CMS-configurable.

Card “Add to bag” must call **authenticated** `POST /cart/items` (login redirect). Still 1-of-1.

### F041–F062 PDP

Production PDP: gallery, lightbox, size-guide, Model Viewer AR (GLB/USDZ/WebXR/Quick Look), WhatsApp, cart/wish. Layout is not the prototype salon. AR tests exist and **must stay green**.

Magnifier, share, related, authenticity chips: Phase 4. Offers/holds: Phase 8. Certs: Phase 10. AI: Phase 12. Journey/hotspots/lighting/guided look/story: Phase 11. Frames: Phase 9.

**Do not** show FR 0/8/15% prices. **Do not** use prototype `SHIP` ETAs. **Do not** expose private certificate files. **Do not** replace P004.

### F063–F068 Directories

Public `GET /artists` is pagination **only** (no `q`). Admin list has `q`. Profiles have name, bios, portrait, style, medium, location. No verified/years/awards.

Categories: name, slug, description, isActive. No region/GI.

Collections and blogs are full CMS. Journal prototype is “coming soon”; **production markdown wins**.

**Phase 5** adds `/artforms`, public artist search, extra fields, restyle.

### F069–F078 House and new lines

`/about` still says Maison d’Art. `/contact` still has example mailto. No `/handmade`, `/homes`, `/business`, `/workshops`, `/gifting`, `/verify`, `/studio`, `/viewing`.

All are **in-scope**. Lookbook, workshops, gifts, commissions, viewing need new tables (Phases 6 and 9). Forms persist in Phase 8.

Gift cards and workshops must not be `gift-` strings in localStorage. They need product types (F122) and, for paid capture, Phase 13.

### F079–F085, F115 Commerce chrome

Cart/wishlist **require auth** (`requireAuth`). `cart_items` has **no quantity**. Checkout creates `pending_payment` + 900s reservation; payment initiate **503** without Razorpay keys. Tests prove qty=1, auth, lock.

**Phase 7** restyles and adds bag drawer. **Phase 13** enables real capture. Guest cart is **not** implemented (U018).

Search overlay exists and submits `/explore?q=`. **Phase 2 / F124** adds debounced overlay results and public artist `q`.

### F086–F103, F111 Experiential and provenance

None of compare, planner, DNA, 3D gallery, colour match, Art Finder, certificates public verify, ledger, commissions, viewing slots, sonic, story beats exist as APIs or routes.

Prototype ledger includes **Simulate tamper** — **forbidden** in production.

AI uses `window.claude` or keywords. Production: **server Anthropic only** (Phase 12).

### F108–F110 Catalogue honesty and logos

Phase 2 homepage already uses photographs. Keep that rule everywhere. Logo SVGs copied; Python generator not ported (not required).

### F116–F124 New entries (previously only in notes)

**F116 Site settings** — `app_settings` key `site`; public `GET /api/v1/settings/site`; admin GET/PUT with audit; admin form. Empty values omitted. Prototype placeholders rejected. **Phase 1 verified.**

**F117 PDP authenticity chips** — handmade, signed, cert, ledger row from `product()`.

**F118 Mega featured artwork** — Admin picker of published UUIDs; panel omitted when unset. Prototype sample IDs never used. **Phase 1 partial** until a live UUID is saved.

**F119 Live email** — replace `mock-email.adapter.js` default when `RESEND_API_KEY` or equivalent is set. Outbox table already exists.

**F120 Live payment** — enable existing `payment.service.js` + webhook. Not a new gateway unless you choose Stripe too.

**F121 Signed URLs** — private certificate/document delivery for owners/admins. Schema stores paths only today; **no** `createSignedUrl` in Express.

**F122 Cart product types** — artwork \| workshop_booking \| gift_card \| frame_option. Highest schema risk. Originals remain unique 1-of-1 lines.

**F123 Breadcrumbs** — Home / Shop / title (prototype PDP/shop).

**F124 Instant search** — overlay filters live catalogue (artworks + artists), not in-memory `PL`.

---

## Unclear items — recommended production answers

These remain **your** decisions. Recommended defaults (audit §7) so implementation can proceed after one approval.

| ID | Topic | Recommended production answer |
|---|---|---|
| U001 | Dead `chat` / `enq` | WhatsApp modal using **admin** number |
| U002 / U025 | My workshops | `/account/workshops` when bookings exist; else `/workshops` |
| U003 | Mega by region | `/artists?location=` / origin filter after Phase 2 |
| U004 | Journal sub-leaves | Real blog slugs |
| U005 | Occasion mega | Gift occasion tags (Phase 9) |
| U006 | Shopify/Sanity | **No.** Stay Express + Supabase |
| U007 | Dark mode | **Implement** Phase 1 |
| U008 | FX | Display via API; charge INR until payments say otherwise |
| U009 | Ledger | Server append-only; **no tamper UI** |
| U010 | Wall product | **Keep P004 AR**; CSS rooms decorative |
| U011 | 3D gallery | Separate `/gallery` CMS rooms; not AR |
| U012 | Contact facts | **You supply**; else omit |
| U013 | Social URLs | **You supply**; else omit |
| U014 | Returns / customs | Legal pages win until you rewrite them |
| U015 | Framing | SKUs Phase 9, not % |
| U016 | Gifts | Implement Phase 9; confirm 24-month validity |
| U017 | Qty originals | **Never** |
| U018 | Guest cart | **No** for artworks |
| U019 | `cstitle` | Use if studio form needs a title |
| U020 | Commission entry | One `/studio` workflow |
| U021 | Ready / New | Ready flag + purchasable; New = published ≤ N days |
| U022 | Hero slides | **Done:** `homepage_hero.slides[]` up to 4, dual-read/write with legacy `storagePath`/`altText` |
| U023 | Sort | Add API `sort` Phase 2 |
| U024 | Pay badges | Only enabled methods (Phase 13) |

**You must still provide:** real email/phone/city, real social URLs, any legal copy changes, gift validity confirmation, workshop paid-vs-reservation.

---

## Conflicts with production (still true)

1. Auth cart vs prototype guest localStorage — **production auth wins**; build auth UX to feel like the prototype bag.
2. 1-of-1 vs quantity — **1-of-1 wins** for originals; qty only on other product types.
3. INR paise vs fake FX — **real FX later**; never fake rates.
4. UUID URLs vs hash slugs — **keep production URLs**.
5. Photos vs SVG catalogue — **photos**.
6. Reservation checkout vs preview thank-you — **reservations**; live pay in Phase 13.
7. Private cert media vs public verify — **new provenance product**, not public buckets.
8. WebXR vs CSS camera — **keep WebXR**; CSS gallery is a different product.
9. JS-only vs README TypeScript — **JS only**.
10. Express vs Shopify/Sanity — **Express**.
11. Admin WhatsApp vs placeholder phone — **admin/CMS**.
12. Real journal vs “coming soon” — **real journal**.
13. `/privacy` `/terms` vs About blob — **keep separate URLs**.
14. Checkout holds vs 48h PDP hold — **different tables**.

---

## Prior Phase 0–3 (starting material, not complete)

Uncommitted storefront work at HEAD `cc089fe` restyled tokens, chrome, homepage analogue, and Explore FILTER_KEYS. Tests: frontend **356/356** at the time of that work; ESLint 0 errors (2 pre-existing warnings); `next build` compiled.

That evidence proves an **adapted salon**, not `index.html` parity, and **no** new backend. Reuse the files. Do not reset them. Do not treat F001–F040 as done.

---

## Integrity

This inventory was updated in the documentation-only audit run. Application code, APIs, schema, and `design-reference/` were not modified.
