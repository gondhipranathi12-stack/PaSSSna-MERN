# PaSSSna MERN - Complete System Documentation

Welcome to the comprehensive technical documentation for the **PaSSSna Restaurant Management System**. This document provides a deep technical analysis of the system architecture, data flow, background jobs, and codebase structure.

---

## 1. System Architecture

PaSSSna is built on a modern, decoupled **MERN stack** (MongoDB, Express, React, Node.js) with real-time event-driven architecture using WebSockets.

### Tech Stack Breakdown
- **Frontend (Client)**: React 18, Vite, React Router DOM, Framer Motion (animations), Context API (state management), Vanilla CSS (custom design system).
- **Backend (Server)**: Node.js, Express.js, Socket.IO.
- **Database**: MongoDB (Mongoose ODM).
- **Caching & Queue**: Redis (via `ioredis`).
- **Authentication**: JWT (JSON Web Tokens) with short-lived access tokens and secure HTTP-only cookies (if configured), bcrypt for password hashing.

### Real-Time Architecture
The system uses **Socket.IO** for live, bi-directional communication.
- **Order Queue**: When a customer places an order, it is broadcasted instantly to the Kitchen and Admin dashboards.
- **Dining Sessions**: In-house diners scan a QR code. Any orders placed from the table immediately update the staff dashboard.
- **Table Status**: When a table is marked "cleaning" or "available", all staff dashboards update without a page refresh.

---

## 2. Directory Structure

The repository is organized into a monorepo format, separating the client and server.

```text
PaSSSna-MERN/
├── client/                     # React Frontend
│   ├── public/                 # Static assets, PWA manifest, service workers
│   ├── src/
│   │   ├── components/         # Reusable UI components (Buttons, Modals, Cards)
│   │   ├── pages/              # Route-level components (Home, Menu, Admin Dashboard)
│   │   ├── context/            # Global state (AuthContext, CartContext, SocketContext)
│   │   ├── utils/              # Helper functions, formatting, constants
│   │   ├── styles.css          # Global design system and responsive styles
│   │   └── main.jsx            # React entry point and routing config
│   └── vite.config.js          # Vite build and dev server configuration
│
├── server/                     # Node/Express Backend
│   ├── src/
│   │   ├── controllers/        # Request handlers (auth, orders, menu, reservations)
│   │   ├── models.js           # Mongoose schemas (Database layer)
│   │   ├── routes.js           # Express route definitions
│   │   ├── middleware.js       # Auth verification, role checks, error handling
│   │   ├── jobs.js             # Background CRON jobs (housekeeping, reports)
│   │   ├── logger.js           # Pino logger configuration
│   │   └── index.js            # Server entry point, middleware setup, Socket.IO init
│   └── package.json            # Server dependencies
│
├── docs/                       # Project documentation and assets
├── .github/workflows/          # CI/CD pipelines
└── README.md                   # Project overview
```

---

## 3. Database Schema & Data Models

The system heavily relies on MongoDB. Key Mongoose models include:

### Core Models
- **`User`**: Handles authentication (Customers and Admins). Contains notification preferences and loyalty points.
- **`MenuItem`**: Represents food items. Supports variants (sizes, flavors), custom ingredients (bases, proteins), and nutritional info. Indexed for fast querying.
- **`Category`**: Organizes menu items for frontend filtering.
- **`Order`**: Tracks order status (pending -> preparing -> ready -> delivered). Links to `User`, `Table`, and `DiningSession`.
- **`Reservation`**: Handles table bookings. Includes time slots, table allocation, and deposit tracking.
- **`Table` & `DiningSession`**: Manages physical restaurant space. Generates secure, expiring QR session codes for in-house dining.

### Operational Models
- **`Inventory`**: Tracks raw material stock. Decremented automatically based on `MenuItem` recipes.
- **`Staff` & `ShiftSchedule`**: HR management, tracking shifts, roles, and payroll.
- **`Promotion`**: Dynamic discount engine (percentage, fixed, BOGO) applied at checkout.
- **`Review`**: Customer feedback linked to specific menu items.

---

## 4. Key Workflows & Data Flow

### 4.1 Order Processing Flow (Delivery/Takeaway)
1. Customer adds items to Cart (stored in local state/Context).
2. Customer proceeds to Checkout.
3. If Stripe is selected, a Payment Intent is generated.
4. On success, `POST /api/v1/orders` is called.
5. Server validates stock, applies promotions, and saves the `Order`.
6. Server emits `order_created` via Socket.IO.
7. Admin Dashboard instantly displays the new order.
8. Server dispatches an email receipt via Resend.

### 4.2 In-House Dining Flow
1. Admin generates a `DiningSession` for Table X (valid for 4 hours).
2. Customer scans the QR code, securely logging them into that specific session.
3. Customer browses the menu and orders directly from their phone.
4. Orders are tagged as `dine_in` and linked to the `sessionCode`.
5. Staff serves the food and updates the status.
6. Customer requests the bill from the app; Session is closed, and table is freed.

---

## 5. Background Jobs (Housekeeping)

The server runs automated CRON tasks via `jobs.js` to ensure data consistency and automate administration:
- **Every 5 Minutes**: 
  - Expires stale dining sessions.
  - Releases locked reservations that were abandoned during checkout.
- **Daily (Midnight)**:
  - Generates financial End-Of-Day (EOD) summary reports.
  - Archives old terminal reservations.
  - Sends birthday greeting emails to users with matching birth dates.
  - Flags long-pending orders for staff review.
- **Threshold Triggers**:
  - Automatically emails Admin when inventory items fall below `minimumQuantity`.

---

## 6. Security & Validation

- **API Hardening**: All API endpoints use `helmet` for security headers and `express-rate-limit` to prevent DDoS attacks.
- **Contract Validation**: `zod` is used for strict runtime type-checking of incoming request bodies (e.g., ensuring `price` is a positive number, emails are valid).
- **Authentication**: Routes are protected by `attachUser` middleware. Actions are gated by Role-Based Access Control (RBAC) (e.g., only `admin` can modify `MenuItem`).
- **Graceful Error Handling**: Centralized error middleware ensures no stack traces leak to the client in production, while logging them to Sentry.

---

## 7. Third-Party Integrations

- **Stripe**: Handles secure credit card processing. Webhooks (`/api/v1/webhooks/stripe`) securely confirm payments and trigger order fulfillment.
- **Resend**: Used for transactional emails (Order Confirmations, Reservation Updates, Password Resets).
- **Cloudinary**: Handles all image uploads (Menu Items, Gallery, Staff Avatars). Images are optimized and served via CDN.
- **Sentry**: Application monitoring and error tracking. Automatically captures unhandled exceptions on the server.

---

*This document serves as the single source of truth for the PaSSSna MERN application architecture. For setup instructions, please refer to the `README.md`.*
