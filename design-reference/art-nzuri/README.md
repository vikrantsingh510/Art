# Art Nzuri — website source code

Gallery website for original Indian art: shop, artists, art advisory, 3D virtual gallery, view-on-your-wall, AI art advisor, digital certificates and more.

This repository is the **complete, original source** of the site as published. Nothing has been rewritten or regenerated for the export.

## What this project is (and is not)

| | |
|---|---|
| Architecture | Single-page application in **one file**, `index.html` (about 235 KB) |
| Languages | HTML5, CSS3, modern JavaScript (ES2020) |
| Frameworks / libraries | **None** — no React, no Tailwind, no build tools |
| External resources | Google Fonts (Cormorant Garamond, Jost); `qrcode-generator` 1.4.4 from cdnjs (QR codes on certificates) |
| Backend / database / auth | **None yet.** Forms, checkout, sign-in, offers and reservations are front-end previews. Artwork, artist and certificate data are sample data inside `index.html`. |
| Images | Every artwork, portrait, room scene and the logo are **drawn in code as SVG**, so there are no image files to manage |

So there are no React components, API routes, database schemas or auth logic to export: they were never part of this build. The planned production stack is described under "Taking it live".

## Project structure

```
art-nzuri/
├── index.html                    # The entire website: markup, styles and scripts
├── assets/
│   └── logo/
│       ├── art-nzuri-logo-horizontal.svg          # Logo for light backgrounds
│       ├── art-nzuri-logo-horizontal-reverse.svg  # Logo for dark backgrounds
│       ├── art-nzuri-logo-stacked.svg             # Stacked logo (packaging, certificates)
│       └── art-nzuri-emblem.svg                   # Emblem only (favicon, social, seals)
├── tools/
│   └── generate-logo.py          # Rebuilds the logo SVGs (optional)
├── package.json                  # Convenience scripts only, no dependencies
├── .env.example                  # No variables needed today; placeholders for the future backend
├── .gitignore
└── README.md
```

`index.html` does not load the files in `assets/logo/`: the logo, favicon and emblem are embedded inline. The SVG files are the brand master files for print, social and future use.

## Run it locally

You need any static web server. Opening the file directly (double-click) mostly works, but a server gives correct behaviour for fonts and the camera feature.

**Option A — Node.js 18+**
```bash
npm start            # serves the folder at http://localhost:3000
```
(`npm install` is not needed: there are no dependencies.)

**Option B — Python 3**
```bash
python3 -m http.server 3000
```
Then open http://localhost:3000.

**Production build:** none. `index.html` is already the production file. `npm run build` only prints this reminder.

## Deploy

Upload the folder to any static host: Vercel, Netlify, Cloudflare Pages, GitHub Pages, AWS S3 + CloudFront, or your own server. Use HTTPS — the live camera in "View on your wall" only works on a secure address.

GitHub Pages: push this repository, then Settings → Pages → deploy from the `main` branch, root folder.

## Map of `index.html`

| Lines (approx.) | Section |
|---|---|
| 1–12 | `<head>`: meta, favicon (inline SVG), fonts, theme pre-load script, QR library |
| 13–376 | `<style>`: design tokens (light and dark colours), layout, components, responsive rules at 1000px and 600px |
| 378–425 | `<body>` shell: announcement bar, top bar with currency, header with logo, theme switch and icons, mega menu, drawers, wall view, guided look, bottom mobile nav |
| 428–433 | Utilities: seeded random numbers, local storage helpers |
| 434–465 | Motif library and art styles: the SVG drawing code for the 12 artforms, portraits |
| 466–499 | Data: artforms, artists, artworks, collections, themes, workshops, masterclasses, journal, currencies |
| 500–533 | State (cart, wishlist, currency), shared components (cards, frames, room scenes), navigation and footer |
| 534–575 | Page views: home, shop and filters, artwork page, artists, artist profile, artforms, workshops, advisory, homes, business, about, journal, gifting, wishlist, bag and checkout |
| 576–661 | Theme and currency, compare, certificates and shipping, magnifier and deep zoom, view on your wall, 3D gallery, room colour match, Art Finder quiz |
| 662–726 | Claude features (AI advisor, voice input, Claude voice, downloads), guided look, gallery wall planner, digital certificate |
| after 726 | Trust features: Raking light (tilt and time-of-day lighting), Sonic gallery, Art DNA, Signs of the hand (hotspots), studio journey, authenticity ledger (SHA-256 chain), Original or print?, Live studio viewing, Commission an artist, Inside a masterpiece (scroll story) |
| 727–802 | Router and event handling (clicks, forms, keyboard, touch gestures), start-up |

Line numbers are approximate. Pages use hash routes, for example `#shop`, `#shop-af-pichwai`, `#product-pichwai-2`, `#artist-meera-joshi`, `#gallery`, `#story`, `#handmade`, `#viewing`, `#studio`, `#dna`, `#planner`, `#certificate-gond-0`, `#verify`, `#compare`, `#cart`.

## How to make common changes

- **Add or edit an artwork:** artworks are generated from `AF` (artforms) and `TT` (titles per artform) in the Data section. Prices come from each artform's `base` value. To use real works with photos, replace the generated `P` list with your own records and change `art()` to return an `<img>`.
- **Add an artist:** edit the `AR` list (id, name, artform, female flag, headwear).
- **Change colours:** edit the variables at the top of `<style>` (`:root` for light mode, `html.nz-dark` for dark mode).
- **Change currencies or rates:** edit the `CUR` list (code, symbol, name, rate from INR).
- **Change the menu:** edit `MENU`. The footer is built in `buildFoot()`.
- **Change contact details:** search for `concierge@artnzuri.com` and `+91 98100 00000`.

## Features that depend on Claude

These use the Claude artifact platform (`window.claude.use(...)`) and only work when the site is opened inside Claude:

| Feature | Inside Claude | Anywhere else |
|---|---|---|
| Nzuri AI art advisor | Claude answers, can read a room photo | Built-in keyword suggestions from the catalogue |
| Voice input | Claude dictation | Browser speech recognition (Chrome, Edge), else hidden |
| Audio guide voice | Claude voice | Browser text-to-speech |
| Download certificate / snapshot | Claude downloads | Button hidden (snapshot can be right-clicked to save) |

To keep the full AI advisor on your own domain, add a small server endpoint that calls the Anthropic API with your key (never put the key in the browser) and point `aiAsk()` at it.

## What is sample data or preview-only

- Artwork pictures are drawn in code as placeholders. Replace them with high-resolution photographs of the real works (and add studio progress photos to the "making of" timeline) before launch.

- Artist names, artworks, prices, certificates and contact details are placeholders.
- Currency rates are fixed estimates.
- Forms (advisory, business, newsletter, sign-in, offers, reservations) show a confirmation but send nothing.
- Checkout stops before payment; no order is created.
- Cart, wishlist, compare, theme and currency are remembered in the visitor's browser only.

## Taking it live (planned production stack)

| Layer | Recommendation |
|---|---|
| Front end | Next.js (React) + TypeScript on Vercel, reusing this design |
| Store engine | Shopify (headless) or Medusa.js |
| Content | Sanity or Strapi |
| Database | PostgreSQL (e.g. Supabase): certificates, provenance, offers, leads |
| Payments | Razorpay (India) + Stripe (international) |
| Images | Cloudinary or Imgix, with deep-zoom tiles |
| Currency | Exchange-rate API, refreshed daily |
| True AR | model-viewer (WebXR) with GLB and USDZ files per artwork |
| Messaging | Resend or SendGrid; WhatsApp Business API |
| CRM, search, analytics | HubSpot or Zoho; Algolia; GA4 + Microsoft Clarity |
| Security | HTTPS, Cloudflare |

`.env.example` lists the variable names this stack will need.

## Regenerating the logo (optional)

```bash
pip install fonttools
TEXGYRE_DIR=/path/to/tex-gyre-fonts python3 tools/generate-logo.py
```
Needs `texgyrepagella-regular.otf` (TeX Gyre Pagella, free under the GUST Font License). The script rewrites the four files in `assets/logo/`.

## Credits and licences

- Fonts: Cormorant Garamond and Jost (SIL Open Font License), via Google Fonts.
- QR codes: qrcode-generator by Kazuhiko Arase (MIT), via cdnjs.
- Logo wordmark outlined from TeX Gyre Pagella (GUST Font License).
- All artwork illustrations, layouts and code are original to this project.
