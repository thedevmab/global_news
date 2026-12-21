# Global Voice Network (GVN) — Official Website Documentation

**Document Version:** 1.0  
**Platform:** Global Voice Network (`gvn-website`)  
**Prepared For:** Company Owner, Executive Leadership, Editorial Management & Technical Operations  
**Last Updated:** December 12, 2026  

---

## 1. Executive Summary

**Global Voice Network (GVN)** is a bilingual (English and Amharic) digital news, media, and editorial publishing platform built on **Next.js (App Router)** and **PostgreSQL**. It combines a fast, SEO-optimized public news website with an enterprise-grade internal **Newsroom Content Management System (CMS)**, role-based editorial workflows, audience engagement tools, and dedicated vertical hubs for Ethiopian and international readers.

### Key Business Capabilities
- **Bilingual Publishing (`en` / `am`):** Full English (`/`) and Amharic (`/am`) reader experiences, bilingual category taxonomy, Ethiopic typography, and linked article translations.
- **Structured Newsroom Governance:** Six-tier Role-Based Access Control (`VISITOR`, `CONTRIBUTOR`, `EDITOR`, `PUBLISHER`, `ADMIN`, `SUPER_ADMIN`) with enforced editorial review, approval, scheduling, and audit logging.
- **Rich Multimedia & Reader Utilities:** Integrated YouTube channel feed, self-hosted/linked podcasts, a live English Premier League (EPL) Match Center, an Ethiopian Birr (`ETB`) multi-currency converter, and an interactive 13-month Ethiopian Calendar.
- **Audience Growth & Monetization:** Double-opt-in email newsletters with campaign management, five configurable advertisement slots (`HEADER`, `MIDDLE`, `SIDEBAR`, `IN_ARTICLE`, `FOOTER`) with click tracking, and a spam-protected public contact inbox.
- **Production Security & Reliability:** Argon2id password hashing, account lockout protection, Content Security Policy (CSP) headers, automated scheduled publishing, and cloud/serverless-ready database media storage.

### Environments & Domain Cutover Status
| Environment | URL / Access | Notes |
|---|---|---|
| **Preview / Test Site** | `https://global-news-git-main-mabiweblog-gmailcoms-projects.vercel.app` | Current Vercel test deployment |
| **Target Production Domain** | `https://globalvoicenetwork.org` | Requires DNS + `AUTH_URL` / `NEXT_PUBLIC_SITE_URL` update and redeploy |
| **Staff Sign-In** | `/login` | Credentials authentication (DB-backed sessions) |
| **Newsroom CMS** | `/admin` | Protected by authentication, RBAC, and `noindex` headers |
| **Password Reset** | `/reset-password` | 30-minute single-use email token flow |

> **Security Note:** Initial administrator credentials and private handover instructions are stored separately in [OWNER-HANDOVER.txt](../OWNER-HANDOVER.txt) (kept out of public channels and version control). Always rotate temporary passwords immediately after first login.

---

## 2. System Architecture & Technology Stack

### 2.1 Core Technology Stack
| Layer | Technology | Version / Specification |
|---|---|---|
| **Framework** | Next.js (App Router, Turbopack) | `16.4.3` |
| **UI Library** | React & React DOM | `19.3.0` |
| **Language** | TypeScript (strict mode) | `5.x` |
| **Styling** | Tailwind CSS + `next-themes` | `4.x` (GVN tokens: Navy `#10213A`, Deep Navy `#0B1730`, Red `#E63946`) |
| **Database & ORM** | PostgreSQL (Neon / Docker) + Prisma | PostgreSQL 16+ / Prisma `6.16.2` |
| **Authentication** | Auth.js (`next-auth`) + Argon2id | `5.0.0-beta.32` / `argon2` `0.44.0` |
| **Rich Text Editor** | TipTap (StarterKit, Table, Image, Link, YouTube) | `3.4.2` |
| **Image Processing** | Sharp + `file-type` (magic-byte check) | `0.35.5` / `16.5.4` |
| **Validation & Sanitization** | Zod + `sanitize-html` | `3.25.76` / `2.17.0` |
| **Email Transport** | Nodemailer (SMTP) | `7.0.6` |
| **Testing** | Vitest (unit/integration) & Playwright + Axe-core (E2E/a11y) | `3.2.4` / `1.55.0` |
| **Runtime** | Node.js | `>= 20.9.0` (LTS) |

### 2.2 High-Level Architecture

```mermaid
flowchart TD
    Reader["Public Reader (Browser / Mobile)"] --> Proxy["Next.js Edge Proxy (src/proxy.ts)<br/>CSP, Security Headers, Maintenance Mode"]
    Staff["Newsroom Staff (Browser)"] --> Proxy

    Proxy --> PublicApp["Public App Routes<br/>(/ and /am/*)"]
    Proxy --> AdminApp["Admin CMS Routes<br/>(/admin/*, /login, /preview/*)"]
    Proxy --> API["Route Handlers<br/>(/api/*, /rss.xml, /sitemap.xml)"]

    PublicApp --> Services["Server Domain Services<br/>(src/server/*)"]
    AdminApp --> Services
    API --> Services

    Services --> Cache["Next.js Cache & Tag Invalidation<br/>(unstable_cache + revalidateTag)"]
    Services --> DB[("PostgreSQL Database<br/>25 Prisma Models + FTS")]
    Services --> MediaStore["Media Storage Layer<br/>(Local Disk or DB MediaObject)"]
    Services --> External["External Integrations<br/>SMTP, Turnstile, YouTube RSS,<br/>ESPN/SportsDB/Football-Data, ETB Rates"]

    Cron["Scheduled Cron Jobs<br/>(/api/cron/* with CRON_SECRET)"] --> Services
```

---

## 3. Public Website Features (Reader Experience)

Every public page supports **English** (`/...`) and **Amharic** (`/am/...`), dark/light mode toggling, responsive mobile navigation with a dedicated mobile bottom bar, and instant header search.

### 3.1 Homepage (`/`, `/am`)
- **Breaking News Ticker:** Displays active, non-expired breaking news items (up to 5 items) with pause-on-hover and an accessible pause/play toggle. Items expire automatically based on `breakingExpiresAt`.
- **Editorial Hero & Top Stories:** Controlled from the CMS via `HomepageSlot` (`1` Lead Story + up to `4` Secondary Stories) plus a Top Stories band and Recent News ticker.
- **Latest News Feed:** Displays published articles in batches of **12** with an interactive **Load More** control (`/api/articles/latest`) featuring loading, empty, and error states.
- **Featured Category Sections:** Curated category blocks (ordered via `HomepageCategory`) showing 4 articles per section in alternating editorial layouts.
- **Multimedia & Engagement Bands:** Showcases Most-Read stories, latest YouTube channel videos, Podcasts, Newsletter subscription form, and configured Advertisement banners (`HEADER`, `MIDDLE`, `FOOTER`).
- **Draft Protection:** Unpublished, scheduled, archived, or trashed articles are strictly excluded from all public queries.

### 3.2 Article Detail Pages (`/[category]/[slug]`, `/am/[category]/[slug]`)
- **Article Header & Metadata:** Category breadcrumb, headline, subheadline, author profile link, publish/update timestamps, estimated reading time, and featured image with credit/caption.
- **Rich Editorial Body:** Renders sanitized TipTap JSON content (headings, lists, blockquotes, tables, embedded images, and safe YouTube/Vimeo embeds).
- **Reader Actions:** Social share buttons (Facebook, X/Twitter, Telegram, WhatsApp, LinkedIn, and Copy Link), related articles (4 items), sidebar/middle/footer ads, and newsletter signup.
- **Analytics & View Counting (`POST /api/views`):**
  - Excludes known bots/crawlers via User-Agent filtering.
  - Deduplicates repeat views per article using an HTTP-only `12-hour` session cookie (`viewed_<articleId>`) and an IP rate limit (`120 req/min`).
  - Updates both cumulative `Article.viewCount` and daily rollups in `ArticleViewDaily`.
- **SEO & 404 Handling:** Outputs `NewsArticle` and `BreadcrumbList` JSON-LD structured data, OpenGraph tags, and returns a genuine HTTP `404` for unpublished/scheduled/deleted content.

### 3.3 Specialized Hubs & Reader Utilities
1. **Sports & Premier League Center (`/sports`, `/am/sports`):**
   - Multi-tab interactive dashboard (`overview`, `live`, `premier-league`, `fixtures`, `results`, `standings`, `statistics`, `news`) combining GVN sports journalism with live English Premier League data.
   - Aggregates standings, live match center, fixtures, results, top scorers, team lineups, match statistics, and commentary timelines from ESPN, TheSportsDB, and Football-Data APIs with tiered revalidation (`30s` live, `120s` match details, `300s` board).
2. **Business & Currency Converter (`/business`, `/business?tab=currency`):**
   - Combines GVN business news with an interactive **24-currency converter** anchored to the **Ethiopian Birr (`ETB`)** (including `USD`, `EUR`, `GBP`, `AED`, `SAR`, `QAR`, `KWD`, `CNY`, `JPY`, `INR`, `KES`, `EGP`, `ZAR`, `NGN`, `CAD`, `AUD`, `CHF`, `TRY`, `SEK`, `NOK`, `DKK`, `SGD`, `HKD` — fiat currencies only).
   - Provides quick-pair presets (`ETB↔USD`, `ETB→EUR`, `ETB→GBP`, `ETB→AED`, `ETB→KES`) with 1-hour cached rate updates and fallback CDN endpoints.
3. **Ethiopian Calendar (`/calendar`, `/am/calendar`):**
   - Full interactive 13-month Ethiopian calendar (`Meskerem` through `Pagumen`, including 5- or 6-day leap-year calculation), bilingual month/weekday labels, Gregorian date conversion, today highlight, and Ethiopian holiday listings.
4. **Videos (`/videos`, `/videos/[slug]`) & Podcasts (`/podcasts`, `/podcasts/[slug]`):**
   - Automatically syncs recent broadcasts from GVN's official YouTube channel (`@globalvoicenetwork_official`, cached every 30 minutes) alongside CMS-managed video entries and podcast episodes with show notes and audio playback.
5. **Full-Text Search (`/search`, `/am/search` & `/api/search`):**
   - PostgreSQL `tsvector` full-text search with `ILIKE` fallback, `<mark>` keyword highlighting, filters by content type (`article`, `video`, `podcast`), category, language, and sort order (`relevance`, `newest`, `oldest`).
6. **Additional Public Pages:**
   - **Categories (`/[category]`)** & **Tags (`/tag/[slug]`)** with 12-per-page pagination and subcategory navigation.
   - **Author Profiles (`/author/[username]`)** showing bio, photo, social links, and published articles.
   - **CMS Static Pages (`/page/[slug]`)** & **About (`/about`)**.
   - **Contact (`/contact`)** and **Newsletter Confirm / Unsubscribe (`/newsletter/confirm`, `/newsletter/unsubscribe`)**.

---

## 4. Newsroom & Editorial CMS (`/admin`)

All `/admin/*` routes require an active authenticated staff session, enforce per-module RBAC permissions, emit `X-Robots-Tag: noindex, nofollow`, and use `private, no-store` caching.

### 4.1 Admin Navigation Modules
| Menu Item | Route | Required Permission | Purpose |
|---|---|---|---|
| **Dashboard** | `/admin` | `dashboard:view` | Real-time metrics (published today, drafts, in review, scheduled, active subscribers, 7/30-day views) and personal work queues |
| **Articles** | `/admin/articles` | `article:create` | Searchable, filterable article table with bulk actions, quick status transitions, and creation/editing |
| **Homepage** | `/admin/homepage` | `homepage:manage` | Assign the 1 Lead Story, up to 4 Secondary Stories, and ordered Homepage Category sections |
| **Breaking** | `/admin/breaking` | `article:manage_breaking` | Manage active breaking news ticker items, labels, ordering, and expiration times |
| **Categories** | `/admin/categories` | `category:manage` | Create/edit hierarchical bilingual (`en`/`am`) categories, colors, slugs, and sort order |
| **Tags** | `/admin/tags` | `tag:manage` | Manage article tags, cleanup, and tag merging |
| **Authors** | `/admin/authors` | `author:manage` | Manage public journalist bylines, avatars, bios, and social links |
| **Media** | `/admin/media` | `media:upload` | Upload images, edit alt text/captions/credits, inspect usage, and browse responsive WebP assets |
| **Users** | `/admin/users` | `user:manage` | Invite staff, assign/change roles, suspend/reactivate accounts (Super Admin protections enforced) |
| **Newsletter** | `/admin/newsletter` | `newsletter:manage` | Manage subscribers and compose/test/send newsletter campaigns |
| **Contact Messages** | `/admin/messages` | `contact:manage` | Triage reader inquiries (`NEW`, `READ`, `REPLIED`, `ARCHIVED`) |
| **Ads** | `/admin/advertisements` | `ad:manage` | Configure ad creatives/scripts, schedule flight dates, and track clicks per slot |
| **Settings** | `/admin/settings` | `settings:manage` | Configure site name, tagline, contact info, social URLs, SEO templates, GA ID, and Maintenance Mode |
| **Audit log** | `/admin/audit` | `audit:view` | Inspect immutable security and editorial audit trails |

### 4.2 Editorial Workflow & Article Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Create Article
    DRAFT --> IN_REVIEW: Submit for Review (Contributor / Editor+)
    IN_REVIEW --> APPROVED: Approve (Editor+)
    IN_REVIEW --> DRAFT: Return with Reason (Editor+)
    APPROVED --> PUBLISHED: Publish Now (Publisher+)
    APPROVED --> SCHEDULED: Schedule Future Publish (Publisher+)
    DRAFT --> PUBLISHED: Direct / Urgent Publish (Publisher+)
    DRAFT --> SCHEDULED: Direct Schedule (Publisher+)
    SCHEDULED --> PUBLISHED: Cron / Manual Publish (Publisher+)
    SCHEDULED --> APPROVED: Unschedule
    SCHEDULED --> DRAFT: Return to Draft
    PUBLISHED --> DRAFT: Unpublish with Reason (Publisher+)
    PUBLISHED --> ARCHIVED: Archive (Publisher+)
    DRAFT --> TRASH: Soft Delete (Publisher+)
    PUBLISHED --> TRASH: Soft Delete (Publisher+)
    ARCHIVED --> TRASH: Soft Delete (Publisher+)
    TRASH --> DRAFT: Restore
```

#### Key Editorial Rules Enforced by the Server
- **Mandatory Rejection/Unpublish Reasons:** Returning an article from `IN_REVIEW → DRAFT` or unpublishing `PUBLISHED → DRAFT` requires a written reason, recorded in `ArticleStateLog` and `AuditLog`.
- **TipTap Editor & Autosave:** Supports rich formatting, tables, images, and YouTube embeds. Automatically saves drafts every **30 seconds** and stores immutable snapshots in `ArticleRevision` for comparison and restoration.
- **Internal Collaboration:** Editors and authors can attach internal `EditorialNote` comments and generate secure, time-limited `PreviewToken` links (`/preview/[token]`) for pre-publication review.
- **Accessibility & SEO Guardrails:** Publishing enforces required alt text on featured images, unique `[slug, language]` constraints, and automatic `SlugRedirect` creation when a published article's slug changes.

### 4.3 Media Library & Storage Pipeline
- **Upload Validation:** Accepts `image/jpeg`, `image/png`, and `image/webp` up to **5 MB** (`MAX_BYTES`), validated server-side using `file-type` magic bytes (never trusting file extensions alone).
- **Automated Optimization:** Every uploaded image is normalized with `sharp` (EXIF orientation, sRGB colorspace) and converted to WebP with **3 responsive variants** (`small`: 480px, `medium`: 960px, `large`: 1600px).
- **Storage Modes (`STORAGE_DRIVER`):**
  - `local`: Stores files in `UPLOAD_DIR` (`./uploads`) for VPS/Docker deployments.
  - `db`: Stores binary payloads in PostgreSQL (`MediaObject`) for serverless platforms like Vercel where local disk is read-only.
  - Media is served uniformly via `/media/*` (rewritten to `/api/media/[...path]`) with immutable cache headers.

---

## 5. Roles & Permissions (RBAC Matrix)

Permissions are enforced server-side on every Server Action and API route via `src/lib/rbac.ts`.

| Capability / Permission | VISITOR | CONTRIBUTOR | EDITOR | PUBLISHER | ADMIN | SUPER_ADMIN |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Public reading, search, contact, newsletter | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Access `/admin` Dashboard (`dashboard:view`) | — | ✅ | ✅ | ✅ | ✅ | ✅ |
| Create & edit **own** articles (`article:create`, `article:edit_own`) | — | ✅ | ✅ | ✅ | ✅ | ✅ |
| Submit own draft for review (`article:submit_review`) | — | ✅ | ✅ | ✅ | ✅ | ✅ |
| Upload media (`media:upload`) | — | ✅ | ✅ | ✅ | ✅ | ✅ |
| Edit **any** article (`article:edit_any`) | — | — | ✅ | ✅ | ✅ | ✅ |
| Review, approve & return articles (`article:review/approve/return`) | — | — | ✅ | ✅ | ✅ | ✅ |
| Manage categories, tags, authors & media library | — | — | ✅ | ✅ | ✅ | ✅ |
| Publish, schedule, unpublish, archive & trash articles | — | — | — | ✅ | ✅ | ✅ |
| Urgent publish override & breaking ticker management | — | — | — | ✅ | ✅ | ✅ |
| Manage homepage hero & category layout (`homepage:manage`) | — | — | — | ✅ | ✅ | ✅ |
| Manage users, newsletter, contact inbox, ads, settings & audit log | — | — | — | — | ✅ | ✅ |
| Full authority over `SUPER_ADMIN` accounts & system safeguards | — | — | — | — | — | ✅* |

*\*Safeguards: The system blocks deleting, suspending, or demoting the last remaining active `SUPER_ADMIN`, and `ADMIN` users cannot modify or escalate `SUPER_ADMIN` privileges.*

---

## 6. Database Architecture (PostgreSQL & Prisma)

The schema (`prisma/schema.prisma`) comprises **25 models** optimized with composite indexes, foreign-key constraints, soft deletes (`deletedAt`), and PostgreSQL `tsvector` full-text search vectors:

| Domain | Models |
|---|---|
| **Identity & Access** | `User`, `Session`, `PasswordResetToken`, `Invitation`, `AuthorProfile` |
| **Editorial Content** | `Article`, `Category`, `Tag`, `ArticleTag`, `ArticleRevision`, `ArticleStateLog`, `EditorialNote`, `PreviewToken` |
| **Multimedia & Assets** | `Media`, `MediaVariant`, `MediaObject`, `ArticleMedia`, `Video`, `Podcast` |
| **Site Curation** | `StaticPage`, `NavigationItem`, `HomepageSlot`, `HomepageCategory`, `BreakingNewsItem`, `SiteSetting` |
| **Audience & Revenue** | `NewsletterSubscriber`, `NewsletterCampaign`, `CampaignArticle`, `CampaignRecipient`, `ContactMessage`, `AdSlot`, `Advertisement`, `AdClick` |
| **Analytics, SEO & Security** | `ArticleViewDaily`, `SlugRedirect`, `RateLimitBucket`, `AuditLog` |

---

## 7. API & Machine-Readable Endpoints

### 7.1 Public & Feed Endpoints
| Endpoint | Method | Purpose |
|---|---|---|
| `/api/articles/latest` | `GET` | Paginated latest published articles for Load More |
| `/api/search` | `GET` | Full-text search across articles, videos, and podcasts |
| `/api/views` | `POST` | Session-deduplicated article view counter |
| `/api/contact` | `POST` | Public contact form submission (Turnstile + honeypot + rate limit) |
| `/api/newsletter/subscribe` | `POST` | Double-opt-in newsletter signup |
| `/api/newsletter/unsubscribe` | `POST` | Signed token newsletter opt-out |
| `/api/media/[...path]` | `GET` | Serves uploaded media (`/media/*` rewrite) |
| `/rss.xml` | `GET` | Main site RSS 2.0 feed |
| `/category/[slug]/rss.xml` | `GET` | Per-category RSS 2.0 feed |
| `/sitemap.xml` | `GET` | Full dynamic XML sitemap (cached 300s) |
| `/news-sitemap.xml` | `GET` | Google News sitemap (last 48 hours of published articles) |
| `/robots.txt` | `GET` | Crawler directives (disallows `/admin`, `/api`, `/preview`, `/login`) |

### 7.2 Auth, Admin & Cron Endpoints
| Endpoint | Method | Purpose |
|---|---|---|
| `/api/auth/[...nextauth]` | `GET` / `POST` | Auth.js session & login handlers |
| `/api/auth/reset-password/request` | `POST` | Generates 30-min single-use password reset email |
| `/api/auth/reset-password/confirm` | `POST` | Validates token and updates Argon2id password hash |
| `/api/admin/articles` | `GET` / `POST` | List and create articles |
| `/api/admin/articles/[id]` | `GET` / `PATCH` / `DELETE` | Fetch, update, or soft-delete an article |
| `/api/admin/articles/[id]/transition` | `POST` | Execute editorial workflow state transition |
| `/api/admin/media/upload` | `POST` | Multipart image upload (5 MB max, WebP variant generation) |
| `/api/admin/contact-messages` | `GET` | List contact inbox messages |
| `/api/admin/contact-messages/[id]` | `PATCH` / `DELETE` | Update read/reply status or remove message |
| `/api/admin/settings` | `GET` / `PATCH` | Read or update `SiteSetting` |
| `/api/cron/publish-scheduled` | `POST` | Publishes due `SCHEDULED` articles & cleans expired `RateLimitBucket` rows (`Authorization: Bearer $CRON_SECRET`) |
| `/api/cron/newsletter` | `POST` | Processes `SENDING` newsletter campaigns in batches when `NEWSLETTER_SENDING_ENABLED=true` |

---

## 8. Security, Privacy & Compliance Controls

1. **Password & Account Lockout:**
   - Passwords require at least **10 characters**, including at least one letter and one number, hashed with **Argon2id**.
   - **5 failed logins** trigger an automatic **15-minute lockout** (`MAX_FAILED_LOGINS = 5`, `LOCKOUT_MS = 15m`). Login errors remain generic to prevent email enumeration.
2. **Session Management:**
   - Sessions expire after **8 hours of inactivity** (`SESSION_INACTIVITY_MS`) and are tracked in the database (`Session`) so revocation or account suspension takes effect immediately.
3. **Edge Proxy & HTTP Security Headers (`src/proxy.ts`):**
   - **Content Security Policy (CSP):** Per-request cryptographic nonce + `'strict-dynamic'` on `/admin`, `/login`, `/reset-password`, and `/preview`; fixed cacheable CSP on public HTML.
   - **Hardening Headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and production `Strict-Transport-Security` (2-year HSTS with preload).
   - **Maintenance Mode:** Toggleable in Admin Settings; cached in memory per server instance for up to **30 seconds** and automatically bypassed for signed-in staff.
4. **Input Validation & Spam Defense:**
   - All inputs are validated via **Zod**; rich HTML/embeds are sanitized via `sanitize-html`; third-party ad scripts are restricted to sandboxed iframes.
   - Contact submissions enforce **Cloudflare Turnstile** verification (when `TURNSTILE_SECRET_KEY` is configured), a silent honeypot field (`website`), duplicate submission detection, and IP rate limiting.
5. **Auditability:**
   - All critical editorial transitions, user/role updates, homepage changes, ad updates, and settings changes write structured records to `AuditLog` (actor, action, entity, metadata, timestamp).

---

## 9. SEO, Performance & Caching

- **Search Engine Optimization:**
  - Dynamic `<title>` templates (`%s | Global Voice Network`), OpenGraph social previews, `NewsArticle` & `BreadcrumbList` JSON-LD, Google News Sitemap (48-hour window), and category RSS feeds.
  - `SlugRedirect` preserves link equity when article URLs change.
  - Admin, login, and preview routes carry `X-Robots-Tag: noindex, nofollow`.
- **Performance & Caching:**
  - Next.js Image optimization serves **AVIF** and **WebP** with a 30-day minimum cache TTL.
  - Immutable `1-year` `Cache-Control` headers on `/brand/*` and `/images/*`.
  - Server-side `unstable_cache` with granular tag invalidation (`articles`, `homepage`, `breaking`, `videos`, etc.) ensures fast public TTFB while reflecting editorial updates immediately upon publish.

---

## 10. Operations, Deployment & Maintenance

### 10.1 Required Environment Variables
See [.env.example](../.env.example) for the full template. Core production variables:
- **Database:** `DATABASE_URL` (pooled Neon URL), `DIRECT_URL` (direct URL for migrations).
- **Auth & URLs:** `AUTH_SECRET` (32+ chars), `AUTH_URL`, `NEXT_PUBLIC_SITE_URL`.
- **Cron & Security:** `CRON_SECRET` (32+ chars), `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
- **Email & Newsletter:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `CONTACT_FORWARD_EMAIL`, `NEWSLETTER_SENDING_ENABLED`, `NEWSLETTER_CONFIRMATION_REQUIRED`.
- **Storage & Analytics:** `STORAGE_DRIVER` (`db` on Vercel, `local` on VPS), `UPLOAD_DIR`, `NEXT_PUBLIC_GA_ID`, `GOOGLE_SITE_VERIFICATION`, `SENTRY_DSN`.

### 10.2 Domain Cutover Checklist (`globalvoicenetwork.org`)
1. Purchase `globalvoicenetwork.org` and add the domain to the Vercel project (`global-news`).
2. Configure DNS `A` / `CNAME` records as instructed by Vercel.
3. Update production environment variables:
   - `AUTH_URL=https://globalvoicenetwork.org`
   - `NEXT_PUBLIC_SITE_URL=https://globalvoicenetwork.org`
4. Update `EMAIL_FROM` and `CONTACT_FORWARD_EMAIL` to official `@globalvoicenetwork.org` addresses once mail DNS (SPF/DKIM/DMARC) is ready.
5. Trigger a production redeploy and verify `/`, `/am`, `/login`, `/admin`, `/sitemap.xml`, and `/rss.xml`.

### 10.3 Scheduled Jobs & Operational Scripts
- **Cron Schedules (Production):**
  - Every 5 minutes: `POST /api/cron/publish-scheduled` (with `Authorization: Bearer $CRON_SECRET`)
  - Every 15 minutes: `POST /api/cron/newsletter` (with `Authorization: Bearer $CRON_SECRET`)
- **CLI Maintenance Commands:**
  - `npm run db:migrate:deploy` — Apply database migrations in production.
  - `npm run db:migrate:recover` — Recovery script for known migration edge cases.
  - `npm run db:seed` — Seed initial categories, ad slots, and default settings (manual only).
  - `npm run setup:admin` — Bootstrap first `SUPER_ADMIN` from `INITIAL_ADMIN_*` env vars (no-ops if one exists).
  - `npm run lint` / `npm run typecheck` — Code quality and strict TypeScript verification.
  - `npm test` / `npm run test:e2e` — Vitest unit/integration suites and Playwright E2E + Axe accessibility checks.

### 10.4 Backup & Disaster Recovery
Full procedures are documented in [BACKUP.md](BACKUP.md):
- **Database:** Daily `pg_dump` (retain >= 14 days) and Neon branching before schema migrations.
- **Media:** Backed up inside the database when `STORAGE_DRIVER=db`; archive `UPLOAD_DIR` daily when `STORAGE_DRIVER=local`.
- **Verification:** Weekly restore drill verifying `npx prisma migrate status`, production build, homepage, article URL, `/media/*`, and `/admin` login.

---

## 11. Known Limitations & Phase 2 Roadmap

As tracked in [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md):
- **v1 Operational Boundaries:**
  - Amharic full-text search uses PostgreSQL `simple` dictionary tokenization (without morphological stemming).
  - Editorial locking uses soft warnings rather than hard exclusive locks.
  - Newsletter bulk delivery remains disabled until `NEWSLETTER_SENDING_ENABLED=true` and SMTP credentials are configured.
  - Single-instance VPS/PM2 hosting is assumed if using `local` disk cache; multi-instance deployments should use Vercel or a shared cache handler.
  - Maintenance mode toggle propagates across Node instances within up to 30 seconds.
- **Planned Phase 2 Enhancements:**
  - Production S3-compatible object storage + external Image CDN.
  - Visual side-by-side article revision diffing and hard exclusive editing locks.
  - Additional UI languages, PWA / push notifications, and reader comments/accounts.
  - Expanded analytics dashboards and multi-region database read replicas.
