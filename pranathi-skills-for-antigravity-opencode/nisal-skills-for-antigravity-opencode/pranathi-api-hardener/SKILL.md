---
name: nisal-api-hardener
description: Backend/API hardening workflow for Nisal's Node, Express, Next.js API, server, webhook, auth, database, upload, payment, email, Cloudinary, Resend, PayHere, SMS, Redis, Mongo, and integration tasks. Use when improving API reliability, security, validation, performance, tests, or "backend eka superb karanna".
---

# Nisal API Hardener

## Purpose

Use this skill to make backend/API work production-ready: safe inputs, correct data flow, reliable errors, tested behavior, and deployable configuration.

Use `$api-goal-runner` as a companion when the user frames the API work as a goal to continue until done.

## Hardening Checklist

- Validate all request inputs with an explicit schema or centralized validator.
- Enforce auth, roles, ownership, and tenant boundaries before data access.
- Avoid mass assignment from `req.body`.
- Use atomic database updates for inventory, counters, balances, limits, and race-prone data.
- Make webhook handlers idempotent and verify signatures where supported.
- Keep secrets in env vars; never log tokens, passwords, cookies, or API keys.
- Set safe CORS, cookie, rate-limit, helmet, file-upload, and body-size behavior.
- Return consistent status codes and safe error messages.
- Add pagination, filtering limits, and indexes for hot read endpoints.
- Add tests for changed route/service behavior and known regression risks.

## API Debug Flow

1. Locate route -> middleware -> controller/handler -> service -> model/schema.
2. Reproduce the failure with a test, smoke request, or focused command.
3. Inspect request shape, auth context, env config, database expectations, and response contract.
4. Patch the smallest layer that owns the bug.
5. Run targeted tests, then typecheck/build if relevant.

## Common Nisal Risks

- Stock/order race conditions in ecommerce/pharmacy flows.
- Checkout without real stock or price validation.
- Long-lived auth cookies without refresh/session controls.
- Upload endpoints accepting unsafe file type, size, or owner.
- Admin routes that trust client-provided role/user fields.
- Cloudinary/Resend/PayHere/SMS integrations missing retries, webhook verification, or error logging.
- Multi-tenant Profile.lk routes that forget profile owner or domain boundaries.

## Verification

Prefer targeted API tests first. If live services are required, mock safely or report the exact missing credential/service while still verifying local logic.

