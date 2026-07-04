<div align="center">
  <img src="docs/assets/logo-animated.svg" alt="PaSSSna Logo" width="250" />
  <h1>PaSSSna Restaurant Management System</h1>
  <p><strong>Premium Dining, Food Delivery, and Complete Restaurant Management</strong></p>

  <!-- Tech Stack Badges -->
  [![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
  [![Node.js](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
  [![Express.js](https://img.shields.io/badge/Express.js-404D59?style=for-the-badge)](https://expressjs.com/)
  [![MongoDB](https://img.shields.io/badge/MongoDB-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
  
  <!-- Repo Badges -->
  <br />
  [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
  [![GitHub stars](https://img.shields.io/github/stars/nisalajurianze/PaSSSna-MERN?style=social)](https://github.com/nisalajurianze/PaSSSna-MERN/stargazers)
  [![GitHub forks](https://img.shields.io/github/forks/nisalajurianze/PaSSSna-MERN?style=social)](https://github.com/nisalajurianze/PaSSSna-MERN/network)
  [![GitHub issues](https://img.shields.io/github/issues/nisalajurianze/PaSSSna-MERN)](https://github.com/nisalajurianze/PaSSSna-MERN/issues)
</div>

<br />

## 📑 Table of Contents
- [🚀 Live Demo](#-live-demo)
- [📸 Platform Highlights](#-platform-highlights)
- [✨ Features](#-features)
- [🛠️ Technology Stack](#️-technology-stack--integrations)
- [📂 Directory Structure](#-directory-structure)
- [🚀 Getting Started](#-getting-started)
- [🤝 Contributing & License](#-contributing)


Welcome to the **PaSSSna MERN** repository! This is a modern, high-performance, full-stack recreation of the PaSSSna Restaurant Management System. Built to scale, it handles everything from seamless customer ordering and table reservations to comprehensive staff management and real-time kitchen operations.

👉 **[View the Complete System Documentation](DOCUMENTATION.md)** for a deep dive into the architecture, data models, and real-time data flows.

---

## 🚀 Live Demo

Experience the PaSSSna MERN system live:
- 🍔 **Customer Portal**: [https://passsna-rms-mern.vercel.app](https://passsna-rms-mern.vercel.app)
- ⚙️ **Admin Dashboard**: [https://passsna-rms-admin.vercel.app](https://passsna-rms-admin.vercel.app)

---

## 📸 Platform Highlights

### Customer Experience
A beautiful, mobile-optimized experience for ordering food, customizing meals, and booking tables.

<div align="center">
  <table>
    <tr>
      <td align="center"><img src="docs/screenshots/customer.png" alt="Customer Home" width="400" /><br/><b>Home Page</b></td>
      <td align="center"><img src="docs/screenshots/menu.png" alt="Menu Page" width="400" /><br/><b>Interactive Menu</b></td>
    </tr>
    <tr>
      <td align="center"><img src="docs/screenshots/details.png" alt="Meal Details" width="400" /><br/><b>Custom Meal Builder</b></td>
      <td align="center"><img src="docs/screenshots/cart.png" alt="Cart" width="400" /><br/><b>Smart Cart Checkout</b></td>
    </tr>
    <tr>
      <td align="center"><img src="docs/screenshots/reservation.png" alt="Table Reservation" width="400" /><br/><b>Table Reservations</b></td>
      <td align="center"></td>
    </tr>
  </table>
</div>

<br/>

### Admin Dashboard
Comprehensive tools for managing staff, orders, inventory, and restaurant performance.

<div align="center">
  <img src="docs/screenshots/admin.png" alt="Admin Dashboard" width="800" />
</div>

---

## ✨ Features

### 🛒 Customer Platform
- **Seamless Ordering**: Browse categories, customize meals (bases, proteins, add-ons), and checkout with Stripe or Cash on Delivery.
- **Table Reservations**: Real-time availability checking, booking management, and deposit handling.
- **Live Order Tracking**: Socket.IO integration for real-time status updates on active orders.
- **Loyalty Program**: Earn points on orders and redeem them for exclusive vouchers and free items.
- **PWA Ready**: Installable as a native app on mobile devices for quick access.

### 💼 Admin & Staff Portal
- **Live Operations**: Real-time order queue management and dining table statuses.
- **Inventory & Housekeeping**: Automated low-stock alerts, stale-order flagging, and scheduled daily/monthly financial reports.
- **Staff Management**: Shift scheduling, performance reviews, and payroll tracking.
- **Promotions Engine**: Create percentage/fixed discounts, BOGO offers, and category-targeted promo codes.
- **Content Management**: Dynamically update home page hero images, promise cards, and gallery assets directly from the dashboard.

---

## 🛠️ Technology Stack & Integrations

- **Frontend**: React (Vite), Framer Motion, Vanilla CSS (Premium Custom Design System).
- **Backend**: Node.js, Express, Mongoose.
- **Database**: MongoDB (with optimized indexing).
- **Real-time**: Socket.IO for live order tracking and kitchen updates.
- **Payments**: Stripe API with signed webhooks.
- **Email Notifications**: Resend API for transactional emails (orders, reservations, alerts).
- **Media Storage**: Cloudinary for optimized image delivery.
- **Security & Performance**: Helmet, Express Rate Limit, Redis caching, Sentry for error tracking, and Zod for strict API contract validation.

---

## 📂 Directory Structure

The project follows a standard monorepo structure separating the client and server.
```text
PaSSSna-MERN/
├── client/                     # React Frontend (Vite)
│   ├── public/                 # Static assets, PWA manifest
│   ├── src/
│   │   ├── components/         # Reusable UI components
│   │   ├── pages/              # Route-level components (Home, Menu, Admin)
│   │   ├── context/            # Global state (Auth, Cart, Socket)
│   │   └── styles.css          # Global design system
│   └── vite.config.js          # Vite build configuration
│
├── server/                     # Node/Express Backend
│   ├── src/
│   │   ├── controllers/        # Request handlers
│   │   ├── models.js           # Mongoose schemas
│   │   ├── routes.js           # API route definitions
│   │   ├── jobs.js             # Background CRON jobs
│   │   └── index.js            # Server entry point & Socket.IO init
│   └── package.json            # Server dependencies
│
├── docs/                       # Project documentation and assets
└── README.md                   # Project overview
```

---

## 🚀 Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/en/) (v20+)
- [MongoDB](https://www.mongodb.com/) (Local or Atlas)
- [Docker](https://www.docker.com/) (Optional, for containerized local stack)

### 2. Environment Setup
Clone the repository and set up your environment variables:
```bash
# Server configuration
cp server/.env.example server/.env

# Client configuration
cp client/.env.example client/.env
```
*(Make sure to fill in your Stripe, Cloudinary, and Resend keys in the `.env` files).*

### 3. Installation & Run (Standard)
```bash
# Install dependencies for both client and server
npm install

# Seed the database with initial data (Categories, Admin user, etc.)
npm run seed --workspace server

# Start the development servers concurrently
npm run dev
```

### 4. Installation & Run (Docker)
If you prefer running the stack via Docker:
```bash
cp .env.example .env
docker compose up --build
docker compose exec server npm run seed
```

### Local URLs
- **Customer App**: `http://localhost:5183`
- **Admin App**: `http://localhost:5174`
- **API Server**: `http://localhost:5000/api`

---

## 🔒 Production Readiness
This application is strictly configured for production safety. In `NODE_ENV=production`, the API will enforce a startup guard, refusing to serve traffic if local MongoDB URIs, development passwords, or missing provider secrets are detected. 

Automated CI/CD is configured via GitHub Actions for rigorous linting, type-checking, and testing prior to deployment.

---

## 🤝 Contributing
Contributions are always welcome! Please read the [CONTRIBUTING.md](CONTRIBUTING.md) file for guidelines on how to get started.

## 📄 License
This project is licensed under the [MIT License](LICENSE).

---

## 👨‍💻 Author
**Nisal Ajurianze**
- GitHub: [@nisalajurianze](https://github.com/nisalajurianze)

If you find this project helpful, please consider giving it a ⭐️ on GitHub!

---
<div align="center">
  <i>Designed and engineered with precision for PaSSSna Restaurant.</i>
</div>
