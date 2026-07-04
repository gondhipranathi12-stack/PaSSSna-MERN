# PaSSSna Laravel-to-MERN Parity Tracker

This file is the compact-safe source of truth for continuing the rebuild. The old Laravel folder must remain read-only reference material.

## Source Reference

- Old Laravel app: `/mnt/d/olama works/PaSSSna/PaSSSna-Restaurant`
- New MERN app: `/mnt/d/olama works/PaSSSna-MERN`
- Old inventory confirmed:
  - 82 Blade views
  - 36 controllers
  - 24 models
  - 40 migrations
  - Seeders, services, mail views, PDF views, config, assets, and demo video

## Required Architecture

- Backend: Express + MongoDB/Mongoose + Socket.IO + Cloudinary + Resend.
- Frontend split:
  - Customer/public app: home, menu, cart, auth, checkout, reservations, dining, dashboard.
  - Admin app: dashboard and every old admin management page.
- Shared API stays one Express server.
- Do not edit or replace the old Laravel folder.

## Customer/Public Pages To Match

- `/`, `/about`, `/privacy-policy`, `/terms-conditions`
- `/menu`, `/menu/search`, legacy `/menu/{category}` filter redirects, `/menu/:id`
- `/cart`, promo apply/remove, summary compatibility, direct checkout
- `/checkout`, success/confirmation
- `/reservation`, success/detail/list/cancel
- `/contact`, `/faq`, review submit
- `/login`, `/register`, `/forgot-password`, `/reset-password/:token`
- `/customer/dashboard`, orders, order detail, invoice, profile, password, delete account
- loyalty rewards/redeem/use, notifications, total spent
- dining login, dining menu, custom meal, dining cart, place order, updates, close table

## Admin Pages To Match

- Admin shell: dark sidebar, red active nav, pending badges, View Site, Logout, white topbar, Back button, notification dot, admin avatar.
- Dashboard:
  - Today's revenue, orders, reservations, available tables
  - weekly sales graph area backed by recent order revenue
  - orders by type graph area backed by recent order counts
  - recent orders, upcoming reservations, low-stock alerts
  - quick actions
  - recommendations from pending orders, low stock, pending reservations
- Orders:
  - filters: search, status, order type, date, clear
  - status count cards
  - table columns: order id, customer, type, items, total, status select, date, view/edit/delete
  - new manual order form with customer info, order type, table, selectable menu items, quantities
  - show/edit/cancel/export/status update
- Reservations:
  - new reservation, calendar view, date search
  - stats cards total/pending/confirmed/completed
  - table with guest, date/time, guests, table, status select, source, actions
  - create/edit table selection grid
- Menu:
  - add item, preview, search
  - category pill filters with icons
  - 4-column menu cards with image, category, popular, prep time, description, flavor/size previews, availability, view/edit/delete
  - create/edit forms for image, category, flavors, sizes, variant images, availability, fast-moving
- Inventory:
  - add item, low-stock view
  - stats total/in-stock/low/out
  - table with sku, category, current/min stock, unit cost, status, restock/edit/delete
  - restock modal with quantity and notes
- Tables:
  - add table, floor plan, status/capacity filters
  - stats total/available/occupied/maintenance
  - table cards with status color, capacity, location, change/edit/delete
  - availability API and floor plan view
- Dining:
  - active tables grid, session details, open dining login, close session with admin password
- Staff:
  - add staff, schedule
  - stats total/active/on-leave/inactive
  - employee table with employee id, role, contact, salary, status, view/edit/delete/toggle
  - schedule update and performance views
- Promotions:
  - create promotion, filters status/type
  - stats total/active/upcoming/expired
  - cards with active toggle, dates, view/edit/delete, analytics
- Contact/Messages:
  - unread/read/replied state, mark all read
  - show message, reply with Resend, archive/delete
- Reports:
  - period filter, revenue/orders/AOV/customers
  - daily sales, orders by type, top selling, reservations, peak hours
  - generate/export PDF/CSV
  - daily/weekly/monthly/sales/inventory/staff/reservation/customer/financial report summaries with payroll-preview and repeat-customer metrics
- Interface/media additions requested by user:
  - Admin interface edit for logo, home hero images/text, footer, offer banner, promise cards
  - Cloudinary image manager for logo/menu/flavor/variant/gallery/promotion/site images

## Current Completion State

- Admin has old-style module renderers for dashboard, orders, reservations, menu, inventory, tables, dining, staff, promotions, contact, reports, interface editing, and media.
- Module filters are functional for orders, reservations, menu, inventory, tables, staff, promotions, and contact.
- Manual order and reservation forms include their operational fields. Calendar, floor-plan, staff schedule, promotion analytics, and live dining panels are connected.
- Staff accounts land in the operational shell with read access, performance metrics, and permitted operations while admin-only CRUD controls stay hidden.
- Customer profile details, optional birthday details, password changes, account deactivation, loyalty redeem/counter-code, persistent notifications, bank-transfer receipt upload, linked dine-in reservations, menu-item review submission, and PDF invoice download are reachable from the UI.
- Customer confirmation pages render delivery, takeaway pickup, and dine-in fulfillment details with order-type-specific progress labels.
- Public order settings keep cart/checkout tax, service, delivery charge, and configured free-delivery threshold display aligned with server totals.
- Production startup requires explicit delivery-fee policy and opening-hours text so launch cannot silently inherit local defaults.
- Public reservation settings keep the reservation page and linked dine-in checkout aligned with the configured maximum party size.
- Future scheduled-order times validate, persist, and appear in customer confirmation, admin Orders, and KDS views.
- Dining table login requires an expiring hashed access token; admin can rotate a QR-ready table link without storing the raw token.
- Dining cart parity includes add, quantity update, item removal, clear-cart, place-order, and guarded table-close flows.
- Dining custom meals now have an admin-managed ingredient catalog separate from inventory and ingredient-usage history.
- Socket events quietly refresh customer order/reservation screens and admin dashboard, KDS, dining, and resource panels.
- Customer/admin split is configured by `VITE_APP_TARGET`; Docker exposes customer on `5183` and standalone admin on `5174`.
- Catalog pricing, promo previews, dining carts, restaurant dates, and daily dashboard statistics are recalculated or normalized server-side.
- Public promo publication filters out future, expired, exhausted, and unsupported legacy campaign modes. Supported category/item-targeted limited-use promos discount only eligible cart subtotals, are claimed atomically, and are released once when an order is reversed.
- Paid-only sales reporting and deferred, idempotent loyalty accrual keep customer spend, admin revenue, reports, CSV exports, cancellation, and refund behavior aligned.
- Monetary loyalty redemptions now create real one-time checkout vouchers with atomic claim/release behavior; free-item rewards are staff/admin counter-fulfilled and deduct recipe inventory when the menu item has configured stock rows.
- Public bank-transfer details are environment-driven, known placeholder contact/bank values are hidden until approved launch values are configured, and storefront fallback sections use live metrics or honest empty/New states rather than invented offers, reviews, or rating counts.
- The Vite config canonicalizes the client root to keep Windows sandbox/workspace-junction builds deterministic.
- Safe housekeeping covers inventory status, expired promotions, expired dining sessions, stale reservation locks, archive-only terminal reservation retention, old read notifications, scheduled daily/weekly/monthly reports, previous-day end-of-day financial summaries, reservation reminders, birthday greetings, stale-order attention alerts, and deduplicated low-stock/report mail alerts.
- Production-only work remains external: provider credentials, infrastructure backups, and deployment smoke.

## Latest Verification

- Docker host checks:
  - `http://127.0.0.1:5000/api/health` returned healthy.
  - Customer Vite app returned `200 OK` on `5183`.
  - Admin Vite app returned `200 OK` on `5174`.
- Builds:
  - `npm run build:customer` passed.
  - `npm run build:admin` passed.
- Server tests:
  - `npm test --workspace server` passed, 41 tests.
- Docker config:
  - `docker compose config -q` passed.
- Auth/API smoke:
  - Admin login succeeded with seeded admin credentials.
  - Authenticated admin orders/menu/tables list endpoints returned data.
  - Forged catalog pricing was corrected server-side and missing catalog items were rejected.
  - Housekeeping integration proof expired a temporary dining session, released its table, normalized zero stock, disabled an expired promo, released a stale reservation lock, and removed an old read notification.
  - QR-access proof rejected missing and invalid tokens, accepted a rotated admin table token, opened a dining session, rejected an invalid review payload, and upserted a validated pending customer review.
  - Transition proof cancelled pending order/reservation records, rejected completed-record cancellation, normalized an empty reservation hold, approved a review into a `5 / 1` aggregate, and restored `0 / 0` after review deletion.
  - PDF buffer proof keeps a typical three-line bank-transfer invoice and report on one A4 page while a thirty-four-line stress invoice continues cleanly across three pages.
  - Fresh-source browser proof covered customer receipt checkout/admin visibility, mobile cart fit, mobile admin navigation, staff read-only controls, staff performance, persisted manager reviews, calendar, menu modal, inventory restock, floor-plan drag, QR rotation, shift scheduling, promotion analytics, report modal, and contact reply without unexpected errors.
  - Fresh-source scheduled-order proof covered customer/admin/KDS visibility, configured reservation limits, and cancelled-progress rendering.
  - Fresh-source accounting proof covered paid-only totals, deferred loyalty award/reversal, atomic promo race/release, invalid promo rejection, and COD payment-intent rejection.
  - Fresh-source loyalty proof covered discount preview, checkout claim, cancellation release, monetary manual-use rejection, free-dessert counter-code display, and admin counter fulfillment.
  - Fresh-source browser proof covered truthful `New` states, mobile home fit, paid-only customer spend, loyalty copy action, supported-only admin promotion modes, and visible offer sections without unexpected errors.
  - Fresh-source browser proof covered generic registration placeholders, sanitized placeholder footer contact values, no failed responses, no console errors, and no page errors.
  - Fresh-source admin browser proof covered targeted promotion code visibility, category targeting summary, edit-modal category selection, and excluded-menu-item state without unexpected errors.
