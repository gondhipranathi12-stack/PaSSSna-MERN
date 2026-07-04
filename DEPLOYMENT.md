# PaSSSna MERN Deployment Guide

This project is prepared for a three-service production setup:

- Customer frontend: Vercel, root directory `client`, build mode `customer`
- Admin frontend: Vercel, root directory `client`, build mode `admin`
- Backend API + Socket.IO: Railway, root directory `server`
- Database: MongoDB Atlas or Railway MongoDB
- Media: Cloudinary
- Email: Resend

Official docs used for this guide:

- Vercel deployments: https://vercel.com/docs/deployments/overview
- Vercel environment variables: https://vercel.com/docs/environment-variables
- Railway health checks/config: https://docs.railway.com/reference/healthchecks

## Local Docker Run

From `/mnt/d/olama works/PaSSSna-MERN`:

```bash
cp .env.example .env
docker compose up --build
```

Open:

- Customer/public app: `http://localhost:5183`
- Separate admin app: `http://localhost:5174`
- API health: `http://localhost:5000/api/health`
- Admin route inside customer dev app if using the all-in-one mode: `http://localhost:5183/admin`

Seed MongoDB inside Docker:

```bash
docker compose exec server npm run seed
```

Run local checks:

```bash
npm run build:customer
npm run build:admin
npm test --workspace server
```

## App Split Option

The current implementation supports both one-codebase and separate-app deployment through `VITE_APP_TARGET`:

- `VITE_APP_TARGET=customer`: public/customer/dining app only.
- `VITE_APP_TARGET=admin`: standalone admin app with old-style admin routes at `/`, `/orders`, `/menu`, etc.
- unset/`all`: combined local app with `/admin/*` still available.

Docker Compose already runs the split:

```bash
docker compose up --build
```

For production, create two Vercel projects from the same `client` directory:

- `passsna-customer`: build `npm run build:customer --workspace client`, output `client/dist`, env `VITE_APP_TARGET=customer`.
- `passsna-admin`: build `npm run build:admin --workspace client`, output `client/dist-admin`, env `VITE_APP_TARGET=admin`.

Both apps can still use the same Railway API and MongoDB. For now the role middleware and admin routes already protect admin data server-side.

## Railway Backend

Create a Railway service from the repository and set:

- Root directory: `server`
- Builder: Dockerfile
- Config file: `server/railway.json`
- Health check path: `/api/health`

Required Railway variables:

```env
NODE_ENV=production
PORT=5000
API_PORT=5000
CLIENT_URL=https://customer.passsna.lk,https://admin.passsna.lk
ADMIN_URL=https://admin.passsna.lk
SERVER_URL=https://api.passsna.lk
MONGO_URI=mongodb+srv://...
JWT_SECRET=replace-with-a-long-random-secret
COOKIE_NAME=passsna_token
ADMIN_EMAIL=admin.passsna@gmail.com
ADMIN_PASSWORD=replace-before-production
ADMIN_PASSWORD_FOR_DINING=replace-before-production
RESTAURANT_NAME=PaSSSna Restaurant
RESTAURANT_EMAIL=hello@passsna.lk
RESTAURANT_PHONE=+94 77 123 4567
RESTAURANT_ADDRESS=42 Lake Road, Colombo
RESTAURANT_OPENING_HOURS=Monday - Friday=11 AM - 10 PM|Saturday - Sunday=12 PM - 9 PM
CURRENCY=LKR
CURRENCY_SYMBOL=LKR 
TAX_RATE=8
SERVICE_CHARGE_RATE=10
DELIVERY_CHARGE=300
FREE_DELIVERY_THRESHOLD=50
BANK_NAME=Approved Bank
BANK_BRANCH=Colombo
BANK_ACCOUNT_NAME=PaSSSna Foods Pvt Ltd
BANK_ACCOUNT_NUMBER=9876543210
RESTAURANT_TIMEZONE=Asia/Colombo
DINING_SESSION_MINUTES=240
DINING_ACCESS_TOKEN_HOURS=24
RESERVATION_ARCHIVE_AFTER_DAYS=180
JOBS_ENABLED=true
JOBS_INTERVAL_MINUTES=5
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
RESEND_API_KEY=...
RESEND_FROM=PaSSSna Restaurant <hello@passsna.lk>
PAYMENT_PROVIDER=adapter
PAYMENT_PUBLIC_KEY=
PAYMENT_SECRET_KEY=
PAYMENT_WEBHOOK_SECRET=replace-with-live-webhook-secret
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
```

Do not copy the sample domains, phone, address, opening hours, bank account, or secrets literally. In `NODE_ENV=production`, the API refuses to start when it detects localhost URLs, development passwords, local MongoDB, missing Cloudinary/Resend/webhook secrets, missing delivery-fee policy values, missing opening-hours text, or the known placeholder restaurant and bank-transfer values.

After the first successful backend deploy:

```bash
railway run npm run seed
```

If using the Railway dashboard instead of CLI, run the seed command once from the service shell.

## Vercel Frontend

Create two Vercel projects from the repository.

Customer project:

- Root directory: `client`
- Framework preset: Vite
- Build command: `npm run build:customer`
- Output directory: `dist`
- Config file: `client/vercel.json`
- Env: `VITE_APP_TARGET=customer`

Admin project:

- Root directory: `client`
- Framework preset: Vite
- Build command: `npm run build:admin:vercel`
- Output directory: `dist`
- Config file: `client/vercel.json`
- Env: `VITE_APP_TARGET=admin`

Required Vercel variables:

```env
VITE_API_URL=https://your-railway-domain.up.railway.app/api
VITE_SOCKET_URL=https://your-railway-domain.up.railway.app
VITE_PUBLIC_SITE_URL=https://your-vercel-domain.vercel.app
VITE_CUSTOMER_SITE_URL=https://your-customer-domain.com
VITE_APP_TARGET=customer-or-admin
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
```

Deploy commands:

```bash
cd client
VITE_PUBLIC_SITE_URL=https://your-customer-domain.com VITE_APP_TARGET=customer npm run build:customer
VITE_PUBLIC_SITE_URL=https://your-admin-domain.com VITE_APP_TARGET=admin npm run build:admin:vercel
```

`client/scripts/generate-seo.mjs` runs before builds and writes `robots.txt` + `sitemap.xml`. Set `VITE_PUBLIC_SITE_URL` to the production public URL before the customer build; otherwise sitemap URLs will default to localhost.

If using GitHub integration, Vercel will create preview deployments for branches and production deployments from the production branch.

## Cloudinary

Admin uploads use `/api/upload`, protected by admin/staff auth.

Use Cloudinary for:

- Logo
- Hero images
- Home offer image
- Menu item images
- Flavor/variant images
- Gallery/future media

The admin screens store returned `url` and `publicId` in MongoDB. If Cloudinary variables are missing locally, uploads fall back to temporary data URLs for development only.

## Resend

Resend is wired for:

- Forgot password
- Contact replies
- Reservation/order lifecycle emails
- Forgot-password and contact-reply emails

Production needs:

- Verified sending domain
- `RESEND_API_KEY`
- `RESEND_FROM`

Never commit Resend or Cloudinary secrets. Keep them in `.env`, Railway variables, or Vercel variables only.

## Payment Adapter

Customer checkout exposes COD or bank transfer for delivery orders and cash or bank transfer for takeaway/dine-in orders. Bank-transfer receipts are stored with the order for admin review. The payment adapter and signed webhook route remain available for a future live provider rollout.

For Stripe:

1. Set `PAYMENT_PROVIDER=stripe`.
2. Add `PAYMENT_PUBLIC_KEY`, `PAYMENT_SECRET_KEY`, and `PAYMENT_WEBHOOK_SECRET`.
3. Point Stripe webhooks to `/api/payments/webhook`.
4. Verify a real `payment_intent.succeeded` event updates `Payment.status`, `Order.paymentStatus`, and order timelines.
5. Never store full card numbers or CVV.

## Production Checklist

- Change all default passwords and `JWT_SECRET`.
- Set `CLIENT_URL` to the exact customer/admin origins and `ADMIN_URL` to the admin origin so email action links open the right app.
- Set `VITE_API_URL` and `VITE_SOCKET_URL` to the Railway API origin.
- Confirm the backend starts in `NODE_ENV=production`; startup now fails fast on development placeholders for URLs, MongoDB, Cloudinary, Resend, webhook, delivery-fee policy, opening-hours text, restaurant contact, and bank-transfer settings.
- Seed production database once.
- Verify `/api/health`.
- Verify login, admin menu CRUD, uploads, contact reply, reservation, checkout, and invoice PDF.
- Keep `JOBS_ENABLED=true` unless another scheduler runs housekeeping; it handles stock labels, expired promos, dining session expiry, stale reservation locks, terminal reservation archive metadata, old read notifications, daily/weekly/monthly reports, reservation reminders, stale-order attention alerts, and low-stock/report email alerts.
- Rotate each table's dining QR-ready link from the admin dining monitor after deployment, then verify valid and expired table access behavior.
- Run:

```bash
npm run build:customer
npm run build:admin
npm test --workspace server
npm audit --omit=dev --audit-level=high
```

## Troubleshooting

- Login cookie missing: check `CLIENT_URL`, HTTPS, CORS, and browser cookie settings.
- Images not uploading: check Cloudinary keys, file type, and max file size.
- Emails not sending: check Resend verified domain and `RESEND_FROM`.
- Mongo fails: check `MONGO_URI`, allow-list, password escaping, and network access.
- Live updates fail: check `VITE_SOCKET_URL` and Railway WebSocket support.
- Vercel refresh 404: confirm `client/vercel.json` SPA rewrite is deployed.
