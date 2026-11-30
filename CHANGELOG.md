# RESIDENZA Changelog

## [v2.4.0] - 2026-11-30 — Installment-Only Sales, MapLibre Overhaul, Poster Generator & Mobile UX
- **Added (Backend)**:
  - Migration `2026_11_30_000002_add_payment_option_and_installment_fields_to_properties_table` adding `payment_option` (`cash` | `installments` | `both`), `installment_years`, and `installment_frequency` (`monthly` | `quarterly` | `semi_annual`) with automatic backfill and sync with `payment_method` / `installment_period_months`.
  - Updated `PortalPropertyController::store()` and `update()` to accept `images[]` (`nullable|array|max:15`, `max:10240` KB) directly via `PropertyMediaService`.
  - Added `2026_11_29_000002_promote_owner_admin_user` and demo property seed migrations (`2026_11_29_000003`, `2026_11_30_000001`).
- **Added / Changed (Frontend)**:
  - **Installment-Only Sales**: Added 3-pill `نظام السداد` selector (`كاش فقط` / `تقسيط فقط` / `كاش أو تقسيط`), dynamic price labeling, `installment_years` & `installment_frequency` inputs, live installment calculator in `PropertyForm`, and updated `PropertyCard`, Map Floating Card, and `PricingBreakdown` (`خطة السداد`).
  - **MapLibre GL Architectural Map**: Upgraded `SohagLuxuryMap` to `maplibre-gl` + `react-map-gl/maplibre` with inline `StyleSpecification` (`نهاري / ليلي` toggle), `fitBounds` auto-zoom, 2-part architectural price pins, and bottom-docked horizontal Floating Preview Card (replacing Leaflet `<Popup>`).
  - **Social Media Poster Generator**: Added `PropertyPosterModal` (`html-to-image` + `qrcode.react`) in `/portal` supporting `1080x1920` Story & `1080x1080` Square PNG export with `/api/image-proxy` CORS safety.
  - **Image Upload & Compression**: Added client-side Canvas resizing/compression (`imageCompression.ts`, max `1920px`, quality `0.85`), `FormData` upload with `_method: 'PATCH'`, and removed Unsplash fallback placeholders from `PropertyCard` and `PropertyGallery`.
  - **Mobile UX Optimization**: Compact mobile hero/search capsule, horizontal snap-scroll carousels for companies/areas/pillars, compact `PropertyCard`, and sticky bottom WhatsApp/Call action bar on `/properties/[slug]`. Also fixed admin navbar wrapping in `Header.tsx` and updated `/contact` to 24/7 online-only details.

## [v2.3.0] - 2026-11-29 — Interactive Sohag Luxury Map & Contact Updates
- **Added (Backend)**:
  - Migration `2026_11_29_000001_add_coordinates_to_properties_table` adding nullable `latitude` and `longitude` (`decimal(10, 7)`) columns to `properties`.
  - Updated `Property` model (`$fillable`, `float` casts, `MATERIAL_EDIT_FIELDS`, and `flushMapPinsCache()` on save/delete/restore and `PropertyImage` changes).
  - Updated `PublicPropertyResource`, `PortalPropertyResource`, `AdminPropertyResource`, `StorePropertyRequest`, `UpdatePropertyRequest`, and `AdminUpdatePropertyRequest` with `latitude` (`between:-90,90`) and `longitude` (`between:-180,180`).
  - Added cached public endpoint `GET /api/v1/properties/map-pins` (`60s` TTL) returning approved, available properties with coordinates, area, category, company, and primary image URL (`59/59` PHPUnit tests, `529` assertions passing).
- **Added (Frontend)**:
  - Installed `leaflet`, `react-leaflet`, and `@types/leaflet` with `ssr: false` dynamic loading (`SohagLuxuryMap` & `SohagLuxuryMapClient`).
  - Styled CartoDB Positron tiles with warm ivory/sepia filter, charcoal/bronze `#CEB38F`-bordered pulse pins, and Arabic RTL popup cards.
  - Built **Picker Mode** (Sohag quick-jump pills for سوهاج الجديدة، الكوامل، مدينة سوهاج، أخميم, click/drag pin, and `"مسح الموقع"`) and **Showcase Mode** (live `/api/v1/properties/map-pins` fetch, area filter bar, and empty-state fallback).
  - Wired into `PropertyForm` (`/portal/properties/new`, `/portal/properties/[id]/edit`), Property Detail (`/properties/[slug]` with conditional `"الموقع على الخريطة"` + `"فتح في خرائط جوجل للملاحة"`), and Homepage (`/` `"استكشف خريطة عقارات سوهاج"`).
- **Changed (Frontend)**:
  - Updated `/contact` page to reflect online-only operations, 24/7 availability, `residenzarealestate@gmail.com`, and `+201557377655` (phone & WhatsApp).

## [v2.2.0] - 2026-11-22 — Admin Control Room & Business Analytics
- **Added (Backend)**:
  - Database migrations for `users.last_seen_at`, `users.is_active`, company plans/quotas (`plan_tier`, `max_properties`, `plan_expires_at`), property/company click counters (`views_count`, `whatsapp_clicks`, `phone_clicks`), and tables `admin_audit_logs`, `areas`, `property_reports`, `buyer_requests`, and `site_settings`.
  - `TrackUserActivity` middleware updating `last_seen_at` (throttled to 2-minute intervals) and `AdminAuditLogger` recording all mutating admin actions.
  - Public endpoints: `POST /api/v1/track/click`, `POST /api/v1/properties/{id}/report`, `POST /api/v1/buyer-requests`, and `GET /api/v1/site-config`.
  - Protected `/api/v1/admin/*` endpoints: `overview`, `properties` (with `is_potential_duplicate` & `is_suspicious_price` flags), `properties/{id}/moderate`, `users/{user}/role`, `users/{user}/status`, `companies`, `areas`, `reports`, `buyer-requests`, `site-settings` (`3MB` magic-byte image validation + path-traversal guard), `audit-logs`, and UTF-8 BOM CSV `export/{type}` with CSV Formula Injection protection.
  - Artisan command `php artisan residenza:make-admin {email}`.
- **Added (Frontend)**:
  - Public hooks: `AnnouncementBar`, `BuyerRequestBanner` ("اطلب عقارك"), property report modal ("إبلاغ عن مشكلة"), and non-blocking WhatsApp/Phone/View click tracking.
  - Protected RTL Admin Control Room pages: `/admin`, `/admin/properties`, `/admin/companies`, `/admin/users`, `/admin/leads-reports`, and `/admin/settings`.

## [v2.1.0] - 2026-11-22 — Official Branding, Agency Storefronts & Companies Directory
- **Added**:
  - Official RESIDENZA SVG branding (`/images/residenza-logo.svg`, `/images/residenza-icon.svg`, `src/app/icon.svg`) and Warm Luxury palette (`#403E3D`, `#9F7753`, `#CEB38F`, `#F3EAD8`).
  - Public Companies & Developers Directory (`/companies`, `GET /api/v1/companies`) wired into main Header, Footer, and Home page showcase.
  - Branded Public Agency Storefront (`/companies/[slug]`, `GET /api/v1/companies/{slug}`) with scoped property filters and compounds/projects tabs.
  - Agency Branding Dashboard (`/dashboard/company`, `POST /api/v1/my-company`) with live storefront preview and compound management.
  - Same-origin Next.js API proxy (`rewrites()`) and security hardening (`57/57` backend tests passing).
