---
name: nisal-frontend-polish
description: Frontend polish, UI quality, responsive design, UX, accessibility, and browser verification workflow for Nisal's React, Vite, Next.js, ecommerce, SaaS, pharmacy, restaurant, admin dashboard, landing page, and portfolio work. Use when the user asks to make UI "superb", beautiful, professional, faster, mobile-friendly, or visually verified.
---

# Nisal Frontend Polish

## Purpose

Use this skill to turn frontend changes into polished, verified UI instead of only edited code. Pair with `$verification`, `$agent-browser-verify`, `$react-best-practices`, `$nextjs`, or `$shadcn` when relevant.

## UI Quality Pass

1. Identify the page type: operational dashboard, storefront, SaaS app, landing page, admin panel, form flow, or public profile.
2. Preserve the existing design system unless the user requested a redesign.
3. Improve the core workflow first: navigation, form state, loading/error/empty states, data clarity, and calls to action.
4. Check mobile and desktop layout constraints.
5. Verify with browser screenshots or automated browser checks when a local target is available.

## Polish Checklist

- Responsive layout with stable dimensions for grids, toolbars, cards, modals, and controls.
- No overlapping text, clipped buttons, layout shifts, or unreadable labels.
- Loading, empty, error, success, and disabled states exist where users expect them.
- Forms have labels, validation messages, keyboard support, and useful submit feedback.
- Admin UIs are dense, calm, scannable, and work-focused.
- Storefront/landing UIs show the real product/service early and clearly.
- Images are optimized, sized, and not purely decorative when users need to inspect content.
- Icons come from existing icon libraries where possible.
- Color palette is not a one-note theme unless the brand requires it.
- Accessibility basics: focus states, contrast, semantic controls, alt text when meaningful.

## Verification

Run the strongest practical set:

- Component/unit tests if present.
- Typecheck/lint/build.
- Browser verification on desktop and mobile viewport.
- Screenshot inspection for text overflow and visual regressions.

Do not claim the UI is polished if it was never rendered and inspected.

