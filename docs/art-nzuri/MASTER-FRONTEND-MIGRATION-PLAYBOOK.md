# ART NZURI — MASTER FRONTEND MIGRATION PLAYBOOK

**Document purpose:** Complete frontend migration from the Art Nzuri HTML prototype to the production application.

**Master design reference:** `design-reference/art-nzuri/index.html`

**Production architecture:** Existing Next.js + React + JavaScript frontend, Express backend and Supabase infrastructure.

---

## 1. Project Objective

The objective is to make the complete Art Nzuri production website match the design, layout, visual experience, navigation, interactions, animations and responsive behaviour of the supplied `index.html` prototype.

The prototype is the **MASTER FRONTEND DESIGN SOURCE OF TRUTH**.

The existing production frontend must not be preserved merely for continuity. Existing layouts, components and styling must be audited and replaced or migrated wherever they differ from the prototype.

However, the existing real backend and business functionality must be preserved and integrated into the migrated frontend.

### The fundamental rule

- Prototype = Design and user experience.
- Existing production backend = Real data and business functionality.
- Next.js + React = Production frontend architecture.

The objective is not to recreate the old frontend with a new colour scheme. It is to migrate the actual prototype experience into the production application.

## 2. Technology and Architecture Rules

- Next.js App Router.
- React.
- JavaScript only. Do not introduce TypeScript.
- Existing Express backend and `/api/v1` APIs.
- Existing Supabase PostgreSQL, Auth and Storage.
- Existing Drizzle ORM.
- Reuse existing API clients, loaders, authentication and business services.
- No unnecessary dependencies.
- No new backend APIs, database tables or migrations without explicit approval.
- Keep the implementation maintainable and component-based.
- Do not paste the entire prototype into one giant HTML or JSX component.

## 3. Six-Step Implementation Workflow

### Step 1 — Complete Prototype Audit

Study the entire `design-reference/art-nzuri/index.html` and its related assets, scripts and styles.

Identify and document:

- Every page and route.
- Every homepage section.
- Header, navigation, menus and footer.
- Artwork listing and detail experiences.
- Artists and collections.
- Journal and editorial pages.
- About, contact and legal pages.
- Search and filtering.
- Cart, wishlist and checkout interfaces.
- Account and authentication interfaces.
- Admin-related interfaces, where represented.
- Animations, hover effects and transitions.
- Mobile navigation and responsive behaviour.
- Modals, drawers, lightboxes and interactive controls.
- All buttons, links, forms and user interactions.
- Prototype-only or demo functionality.

Do not inspect only the homepage. Audit the complete prototype.

**Deliverable:** Complete prototype feature and page inventory.

### Step 2 — Production Gap Analysis

Inspect the current production application and compare it against the prototype.

For every feature, determine:

- What exists in the prototype?
- What exists in production?
- What is visually different?
- What is missing?
- What existing backend functionality supports it?
- What must be replaced?
- What must be preserved?
- What is unsupported or requires a product decision?

Do not assume that previously completed frontend phases are correct simply because their tests passed.

**Deliverable:** Prototype-versus-production gap analysis.

### Step 3 — Feature-to-Production Mapping

Map every prototype feature to its production implementation.

The mapping must identify:

| Requirement | Mapping |
|---|---|
| Prototype page/section | Exact source location or feature |
| Production route | Existing or required route |
| React component | Existing or proposed component |
| Styling/assets | Prototype styles and assets to migrate |
| Data source | Existing API, loader or Supabase source |
| Interaction | Expected production behaviour |
| Preservation | Existing functionality that must remain |
| Status | Not started, mapped, implemented, verified |

Do not invent API endpoints or data fields.

If a prototype feature has no real backend support, identify it honestly and propose a safe alternative. Wait for approval if a new backend capability is required.

**Deliverable:** Complete production migration mapping and phased implementation plan.

### Step 4 — Phase-wise Implementation

Implement the migration in clearly defined phases.

Important rules:

1. Complete the audit and mapping before implementation.
2. Present the phase scope, affected files, risks and acceptance criteria.
3. Wait for explicit user approval.
4. Provide one comprehensive Cursor Agent prompt for the entire approved phase.
5. Implement the complete phase in one Cursor run rather than splitting it into unnecessary micro-steps.
6. Do not silently expand the approved scope.
7. Preserve uncommitted work.
8. Do not commit, push or deploy unless explicitly requested.

Do not start the next phase until the current phase has been verified and approved.

### Step 5 — Complete Verification

After Cursor finishes a phase, review its implementation report and available evidence.

Required checks:

- Prototype-to-production visual comparison.
- Desktop screenshots.
- Tablet screenshots.
- Mobile screenshots.
- Responsive layout and overflow.
- Navigation and interactions.
- Real API and data integration.
- Authentication and authorization where relevant.
- Loading, empty and error states.
- Existing functionality regression tests.
- Focused tests.
- Full frontend test suite.
- ESLint.
- Production build.
- Browser verification.

For relevant phases, also smoke-test:

- Admin CMS.
- Cart and wishlist.
- Checkout reservation flow.
- AR/WebXR/USDZ.
- Artwork detail and real image loading.

A successful build alone does not mean the prototype has been migrated correctly.

**Deliverable:** Phase verification report with screenshots, test results, issues and remaining gaps.

### Step 6 — Ongoing Documentation and Tracking

Maintain this playbook as the master instruction document.

Also maintain the project's implementation roadmap and master feature inventory.

After each phase:

- Update implementation status.
- Record files and components changed.
- Record APIs and data sources reused.
- Record tests and browser evidence.
- Record unresolved decisions.
- Record deferred or unsupported features.
- Record regressions and fixes.
- Record the exact next phase.

Never mark a feature complete without evidence.

---

## 4. Non-Negotiable Production Preservation Rules

The frontend design can be replaced. Real business functionality must not be accidentally broken.

### Existing functionality to preserve

- Express APIs under `/api/v1`.
- Supabase authentication and RLS.
- Existing admin CMS and management features.
- Real artwork, artist, collection and journal data.
- Existing artwork image storage and upload behaviour.
- Authenticated cart and wishlist.
- Customer accounts and addresses.
- Reservation-based checkout and order functionality.
- Existing AR/WebXR/USDZ experience.
- Existing size-guide photo overlay.
- Upload validation, constraints and retry behaviour.
- Existing WhatsApp settings managed through admin.
- Private certificate media handling.

### Commerce rules

- Artwork inventory is one-of-one.
- Do not introduce quantity steppers.
- Cart and wishlist must use authenticated production functionality.
- Do not introduce prototype localStorage commerce.
- Checkout is a reservation flow.
- Do not show fake payment success.
- Payment capture remains deferred until explicitly approved.

### Data and routing rules

- Preserve production URLs and existing route compatibility.
- Use real production UUIDs and slugs.
- Never use prototype sample IDs as production IDs.
- Use real backend data.
- Do not create fake artists, artworks, collections, reviews or journal content.
- Do not invent unsupported filters or endpoints.

### Visual and feature rules

- Use prototype visuals and interactions as the target.
- Do not substitute a simpler existing layout just because it is already implemented.
- Do not replace real AR with a fake CSS camera experience.
- Do not expose private certificate media.
- Do not invent framing prices, delivery promises or payment capabilities.
- Do not silently discard prototype features. Map unsupported features and record their status.

---

## 5. Approval Gates

| Gate | Required approval |
|---|---|
| Complete audit | User reviews audit |
| Gap analysis and mapping | User reviews migration plan |
| Each implementation phase | Explicit user approval |
| Phase verification | User reviews results |
| Next phase | Explicit user approval |
| Backend/schema/API expansion | Separate explicit approval |
| Commit, push or deployment | Explicit request |

**Never assume approval from silence.**

If a requirement is unclear, ask one focused question rather than making a consequential assumption.

---

## 6. Cursor Agent Prompt Template

Use this structure for each approved implementation phase.

**ROLE:** Act as a senior frontend architect and engineer responsible for migrating Art Nzuri's production frontend to match the supplied HTML prototype.

**MASTER DESIGN SOURCE:** `design-reference/art-nzuri/index.html`

**PROJECT CONTEXT:** Read this master playbook, the implementation roadmap and the master feature inventory before making changes.

**PHASE:** [Phase name and number]

**APPROVED SCOPE:** [Exact features and pages approved for this phase]

**REQUIRED WORK:**

1. Inspect the relevant prototype implementation.
2. Inspect existing production components and APIs.
3. Follow the approved prototype-to-production mapping.
4. Implement the complete approved phase.
5. Preserve all existing real business functionality.
6. Use JavaScript, React and the existing Next.js architecture.
7. Match prototype visuals and interactions as closely as production constraints allow.
8. Do not introduce fake data or unsupported backend functionality.
9. Run the required tests and production build.
10. Verify desktop, tablet and mobile behaviour.
11. Capture screenshots and report any differences or limitations.

**PROHIBITIONS:**

- Do not preserve old frontend styling merely for continuity.
- Do not introduce TypeScript.
- Do not invent APIs or database fields.
- Do not add dependencies without approval.
- Do not alter unrelated phases.
- Do not reset, revert or overwrite unrelated uncommitted work.
- Do not commit, push or deploy.

**FINAL REPORT REQUIRED:**

- Features completed.
- Prototype sections migrated.
- Files changed.
- Components created or replaced.
- APIs and data sources reused.
- Existing functionality preserved.
- Tests, lint and build results.
- Desktop, tablet and mobile screenshots.
- Known differences and unresolved issues.
- Deferred features.
- Recommended next phase.

Stop after reporting. Do not begin another phase.

---

## 7. Master Progress Tracker

| Workstream | Status |
|---|---|
| Complete prototype audit | Pending reassessment |
| Production gap analysis | Pending |
| Feature-to-production mapping | Pending |
| Phase-wise migration plan | Pending |
| Implementation | Pending reassessment |
| Verification | Pending reassessment |

Previously implemented Phase 0–3 work must be audited against the master prototype before being accepted as final migration work.

Do not assume previous visual implementations satisfy this new objective.

---

## 8. Definition of Done

The Art Nzuri frontend migration is complete only when:

1. All approved prototype pages and sections are migrated.
2. Production visuals closely match the prototype.
3. Prototype navigation and interactions work in production.
4. Responsive behaviour is verified.
5. Real backend data and existing business functionality work.
6. Existing authentication, admin and commerce functionality remain intact.
7. No fake prototype data or demo-only commerce leaks into production.
8. Tests, lint and production build pass.
9. Desktop, tablet and mobile browser evidence is available.
10. All deferred features and unresolved decisions are documented.

**Final project principle: Build the Art Nzuri prototype experience as the real production website, powered by the existing production backend.**

This document is the master reference for all future Art Nzuri frontend migration work.
