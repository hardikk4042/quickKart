<div align="center">

# ⚡ QuickKart

### Everything you need. Delivered fast.

A full-stack, AI-powered quick-commerce platform built with **React + Vite + Tailwind CSS**, **Node.js + Express**, **Neon Serverless PostgreSQL (Prisma 7)**, and **Vercel Serverless Functions** — complete with 12-minute express styling, AI cart & recipe discovery, Email OTP authentication, live order tracking, role-based portals, and Jest automated testing.

[![Live Demo](https://img.shields.io/badge/Live%20on%20Vercel-quickkart--wine.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://quickkart-wine.vercel.app)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/Neon%20PostgreSQL-Prisma%207-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Jest](https://img.shields.io/badge/Jest-100%20Unit%20Tests-C21325?style=flat-square&logo=jest&logoColor=white)](https://jestjs.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

</div>

---

## 🌐 Live Deployment

- **Production Web App & API:** **[https://quickkart-wine.vercel.app](https://quickkart-wine.vercel.app)**
- **Health Check:** [`https://quickkart-wine.vercel.app/health`](https://quickkart-wine.vercel.app/health)
- **GitHub Repository:** [`https://github.com/hardikk4042/quickKart`](https://github.com/hardikk4042/quickKart)

---

## 📋 Table of Contents

- [Live Deployment](#-live-deployment)
- [About the Project](#-about-the-project)
- [Core Features](#-core-features)
- [AI Intelligence Architecture](#-ai-intelligence-architecture)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [API Overview](#-api-overview)
- [Pages & Routes](#-pages--routes)
- [Local Setup & Development](#-local-setup--development)
- [Testing with Jest](#-testing-with-jest)
- [Team Contribution (4 Members)](#-team-contribution-4-members)
- [Documentation](#-documentation)
- [License](#-license)

---

## 🚀 About the Project

**QuickKart** is an end-to-end 10–20 minute quick-commerce platform engineered as a monorepo and deployed on **Vercel** (`frontend/dist` + `/api/index.js` Serverless Express handler) backed by **Neon PostgreSQL** via Prisma 7's WebSocket adapter (`@prisma/adapter-neon`).

Every customer screen, admin console, store manager dashboard, and coupon/order flow is backed directly by live database queries and validated server-side APIs — with **zero mock data or placeholder pages**.

---

## ✨ Core Features

### 🛍️ Customer Storefront
- **Editorial Storefront UI:** Pure white aesthetic, high-glow product cards with rotating multi-image previews (`2–3` verified product photos per SKU), and a white circle-out portal transition into product details.
- **Smarter Discovery (`/search`, `/category/:slug`):**
  - URL-synced search, parent/subcategory chips, rupee price-range validation, pagination, and multi-criteria sorting (`relevance`, `price_asc`, `price_desc`, `rating`, `discount`).
  - Live debounced search autocomplete directly from Neon PostgreSQL.
- **Blinkit-Style Product Details (`/product/:id`):** Centered image gallery, product nutrition & description metadata, stock status, wishlist toggle, and similar-product recommendations.
- **Smart Cart & Coupons (`/cart`):** Persistent cart state, free-delivery progress bar (`₹399`), live PostgreSQL coupon validation (`WELCOME50`, `SAVE100`, `FREESHIP`, `SAVE20`), and real-time AI pairings.
- **Multi-Step Secure Checkout (`/checkout`):**
  - Saved address management (`GET/POST/PATCH/DELETE /api/addresses`) + OpenStreetMap Nominatim reverse/forward geocoding.
  - Multi-option checkout UI (**UPI**, **Card**, **Wallet**, **Net Banking**, **COD**) in sandbox mode.
  - Server-side validation: Zod schemas, `idempotencyKey` deduplication, address ownership verification, product price-drift checks, coupon eligibility rules, and atomic SQL inventory reservation (`quantityOnHand - quantityReserved >= qty`).
- **Live Order Tracking (`/track/:id`):** Auto-polls `GET /api/orders/:id/track` every `6s` with saved `OrderStatusHistory` timestamps (`CONFIRMED → PACKING → READY_FOR_PICKUP → OUT_FOR_DELIVERY → DELIVERED`), dynamic ETA, and assigned delivery partner card.

### 🔐 Authentication & Email Delivery
- **Email + Password + 6-Digit Email OTP:** Registration (`POST /api/auth/register`) and Login (`POST /api/auth/login`) issue time-limited (`5 min`) HMAC-SHA256 OTP challenges via **Nodemailer + Gmail SMTP** before issuing JWT sessions.
- **Welcome Email:** Automatically dispatched upon verifying registration OTP.
- **Security Hardening:** Fixed-window rate limiting on auth & OTP routes, attempt lockout (`5` max attempts), `60s` resend cooldown, and strict Role-Based Access Control (`CUSTOMER`, `ADMIN`, `STORE_MANAGER`, `DELIVERY_PARTNER`).

### 🛡️ Admin Panel (`/admin`)
All admin modules operate directly against Neon PostgreSQL:
- **Overview Dashboard (`/admin`):** Live KPI cards (`Total Orders`, `Weekly/Today Revenue`, `Active Users`, `Low Stock Alerts`), 7-day revenue/order chart, category SKU breakdown, and recent orders feed.
- **Manage Users (`/admin/users`):** Full user directory with search & role filter pills, **Add User**, **Edit Role/Details/Password**, **Active/Suspended Toggle**, and **Delete User** with self-protection guards.
- **Orders, Products, Categories, Inventory & Stores:** Full catalog, order status lifecycle, stock adjustment, and dark-store management.

### 🏪 Store Manager (`/store`) & 🛵 Delivery Partner (`/delivery`)
- Store-scoped incoming order queue (`Mark Packing → Ready for Pickup → Out for Delivery → Delivered`), store catalog & stock controls, and rider availability console.

---

## 🤖 AI Intelligence Architecture

QuickKart includes purpose-built **non-chatbot AI capabilities** powered by a 3-tier resilient pipeline:

```
Request ─▶ 1. Google Gemini API (gemini-2.5-flash, 2.5s timeout)
              │ fallback on quota / network error
              ▼
           2. Hugging Face Inference Router
              │ fallback if unavailable
              ▼
           3. PostgreSQL Order Co-Occurrence + Culinary Rules + Keyword Scoring
```

1. **Smart Cart Suggestions (`POST /api/ai/cart-suggestions`):**
   - Triggers a non-intrusive *"Goes Well With"* toast when adding an item (e.g., Milk → Bread, Eggs, Butter) and powers the *"Complete Your Basket"* bar in `/cart` while prioritizing items that help unlock free delivery.
2. **Natural-Language & Recipe Search (`GET /api/ai/search?q=...`):**
   - Understands meal, recipe, and budget intent (e.g., *"ingredients for pasta"*, *"breakfast combo"*, *"snacks under ₹200"*), extracts structured keywords & rupee caps, and matches active in-stock PostgreSQL SKUs.

---

## 🛠 Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 8, Tailwind CSS v3, React Router v6, Zustand, Axios, Lucide React, Recharts, react-hot-toast, canvas-confetti |
| **Backend** | Node.js, Express 4, Zod, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `morgan`, Nodemailer (Gmail SMTP) |
| **Database & ORM** | Neon Serverless PostgreSQL + Prisma 7 (`@prisma/adapter-neon` WebSockets), MongoDB + Mongoose (reviews module) |
| **AI Providers** | Google Gemini API, Hugging Face Inference API, PostgreSQL deterministic & co-purchase fallback |
| **Testing** | Jest 29 (`10` unit suites / `100` tests) + Supertest integration tests |
| **Hosting & CI** | Vercel (`vercel.json` + `api/index.js` Serverless Entry) & GitHub Actions |

---

## 📁 Project Structure

```
quickKart/
├── api/
│   └── index.js                     # Vercel Serverless Function entry wrapping Express app
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma            # Complete PostgreSQL relational schema (15+ models)
│   │   └── seed.js                  # Catalog, stores, inventory & role accounts seed
│   ├── src/
│   │   ├── config/                  # env, Neon Prisma client, MongoDB, logger
│   │   ├── middleware/              # authenticate, authorize RBAC, validate (Zod), rateLimit, error
│   │   └── modules/
│   │       ├── admin/               # Dashboard live metrics & Admin Users CRUD
│   │       ├── addresses/           # Saved addresses + OpenStreetMap Nominatim geocoding
│   │       ├── ai/                  # Gemini -> Hugging Face -> PostgreSQL AI engine
│   │       ├── auth/                # Register, Login, Email OTP, Welcome Mail, JWT
│   │       ├── categories/          # Category hierarchy & slug lookup
│   │       ├── coupons/             # Active coupon listing & server validation
│   │       ├── delivery/            # Delivery partner routes
│   │       ├── inventory/           # Multi-store stock tracking & adjustments
│   │       ├── orders/              # Transactional checkout, idempotency & status history
│   │       ├── products/            # Catalog CRUD, filtering, sorting & search
│   │       ├── reviews/             # MongoDB post-delivery product reviews
│   │       ├── storeManager/        # Store-scoped fulfillment & inventory APIs
│   │       ├── stores/              # Dark store management
│   │       └── users/               # Authenticated customer profile APIs
│   └── tests/
│       ├── unit/                    # 10 Jest unit suites (100 passing tests)
│       └── integration/             # Supertest API route suites
├── frontend/
│   └── src/
│       ├── admin/                   # AdminLayout, AdminDashboard, AdminUsers, Orders, Products, Categories, Inventory, Stores
│       ├── components/              # Navbar, BottomNav, SearchBar, ProductCard, ProductPortalOverlay, CartSuggestionsToast, etc.
│       ├── delivery/                # DeliveryDashboard
│       ├── hooks/                   # useAuth, useCart, useSocket (6s order polling)
│       ├── pages/                   # Home, Search, CategoryListPage, CategoryPage, ProductDetails, Cart, Checkout, OrderTracking, Orders, Account, Login, Register, etc.
│       ├── routes/                  # ProtectedRoute (role-guarded)
│       ├── services/                # Modular Axios API clients
│       ├── store/                   # Zustand stores (auth, cart, wishlist, location, ui)
│       └── storeManager/            # StoreLayout, StoreDashboard, StoreOrders, StoreProducts, StoreInventory
├── documentation/
│   ├── QuickKart.pptx               # Final Project Presentation
│   ├── TEAM_CONTRIBUTION.md         # 4-member ownership breakdown across every page & module
│   ├── FINALE_SIGNOFF.md            # Release verification sign-off
│   └── README.md
├── docs/                            # Engineering architecture, API & DB reference notes
├── docker/                          # Docker Compose & Prometheus config
├── package.json                     # Root test & build shortcuts
└── vercel.json                      # Vercel SPA rewrite + /api serverless routing config
```

---

## 🔌 API Overview

| Prefix | Highlights |
|---|---|
| `GET /health` | Service health check |
| `/api/auth/*` | `register`, `login`, `verify-otp`, `resend-otp`, `me` |
| `/api/products/*` | List, filter (`categorySlug`, `minPrice`, `maxPrice`, `sort`), search, similar items |
| `/api/categories/*` | Active category tree, slug metadata & admin CRUD |
| `/api/ai/*` | `POST /cart-suggestions`, `GET /search` |
| `/api/coupons/*` | `GET /` active DB coupons, `POST /validate` |
| `/api/addresses/*` | User address CRUD, default switch, reverse/forward geocoding |
| `/api/orders/*` | Idempotent transactional checkout, `/orders/:id/track`, status updates |
| `/api/admin/*` | `GET /dashboard`, `GET/POST/PATCH/DELETE /users`, `GET/PATCH /orders` |
| `/api/store/*` | Store Manager orders, products & stock controls |
| `/api/reviews/*` | Post-delivery customer reviews (MongoDB) |

---

## 📄 Pages & Routes

| Route | View | Access |
|---|---|---|
| `/` | Editorial Home Storefront | Public |
| `/search` | Catalog Search, Price/Category Filters & AI Recipe Search | Public |
| `/category` · `/category/:slug` | Categories & Subcategory Filtering | Public |
| `/product/:id` | Blinkit-style Product Details & Nutrition View | Public |
| `/cart` | Shopping Cart, Live Coupons & AI Basket Suggestions | Public |
| `/wishlist` | Saved Wishlist | Public |
| `/login` · `/register` | Auth + 6-Digit Email OTP Verification | Public |
| `/checkout` | Address, Multi-Option Payment & Order Review | Authenticated |
| `/order-confirmed/:id` | Confirmation Summary | Authenticated |
| `/orders` · `/orders/:id` · `/track/:id` | Order History, Details & 6s Live Status Tracking | Authenticated |
| `/account` · `/account/edit` · `/account/addresses` | Profile & Saved Addresses | Authenticated |
| `/notifications` · `/review/:orderId` | Order Alerts & Post-Delivery Review | Authenticated |
| `/admin` · `/admin/users` · `/admin/orders` · `/admin/products` · `/admin/categories` · `/admin/inventory` · `/admin/stores` | Admin HQ Portal (100% Live DB) | `ADMIN` |
| `/store` · `/store/orders` · `/store/products` · `/store/inventory` | Store Manager Portal | `STORE_MANAGER` |
| `/delivery` | Delivery Partner Console | `DELIVERY_PARTNER` |

---

## 🏁 Local Setup & Development

### Prerequisites
- **Node.js `20.x` / `22.x`** and **npm**
- A **Neon PostgreSQL** connection string (`DATABASE_URL`)
- Gmail SMTP credentials (16-char App Password) for Email OTP & Welcome emails
- Optional: `GEMINI_API_KEY` and `HF_API_KEY` (AI engine automatically falls back to PostgreSQL if omitted)

### 1. Clone & Configure Backend

```bash
git clone https://github.com/hardikk4042/quickKart.git
cd quickKart/backend
npm install
```

Create `backend/.env` with:

```env
PORT=3000
NODE_ENV="development"
CORS_ORIGIN="http://localhost:5173"

DATABASE_URL="postgresql://<user>:<password>@<neon-host>/neondb?sslmode=require"
JWT_SECRET="<your-jwt-secret>"
JWT_EXPIRES_IN="7d"

OTP_DIGEST_KEY="<long-random-hmac-secret>"
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=465
SMTP_SECURE="true"
SMTP_USER="<your-email@gmail.com>"
SMTP_PASS="<gmail-16-char-app-password>"
SMTP_FROM="QuickKart <your-email@gmail.com>"

# Optional AI keys (PostgreSQL fallback active automatically if unset)
GEMINI_API_KEY="<your-gemini-key>"
GEMINI_MODEL="gemini-2.5-flash"
HF_API_KEY="<your-huggingface-token>"
```

Generate Prisma client & start the API server:

```bash
npx prisma generate
npm run dev          # Starts Express API on http://localhost:3000
```

### 2. Configure & Run Frontend

In a second terminal:

```bash
cd quickKart/frontend
npm install
npm run dev          # Starts Vite dev server on http://localhost:5173
```

*(The Vite dev server automatically proxies `/api` requests to `http://localhost:3000`, or you can set `VITE_API_URL` in `frontend/.env`.)*

---

## 🧪 Testing with Jest

Run the full unit test suite from either the **`quickKart/` root** or **`quickKart/backend/`**:

```bash
# Run all 10 Jest unit suites (100 tests)
npm run test:unit

# Or run a targeted Jest suite inside backend/
cd backend
npx jest tests/unit/adminUsers.service.test.js
npx jest tests/unit/ai.service.test.js
npx jest tests/unit/auth.service.test.js
```

### Test Coverage Highlights
- `tests/unit/adminUsers.service.test.js` — 6 cases covering Admin User List, Create, Duplicate Conflict, Update, Delete & Self-Delete Guard
- `tests/unit/ai.service.test.js` — 5 cases covering Gemini primary response, PostgreSQL pairing fallback, pasta recipe intent, rupee budget cap & empty-query handling
- `tests/unit/auth.service.test.js` — Register/Login OTP generation, Welcome email trigger, attempt limits, expiry & cooldown enforcement
- `tests/unit/authorization.middleware.test.js`, `addresses.service.test.js`, `category.service.test.js`, `product.service.test.js`, `users.service.test.js`, `review.service.test.js`, `rateLimit.middleware.test.js`
- `tests/integration/*.test.js` — Supertest HTTP + PostgreSQL route integration tests (`npm run test:int`)

---

## 👥 Team Contribution (4 Members)

Every frontend page, backend module, and test suite is assigned across our 4-person team (full breakdown in [`documentation/TEAM_CONTRIBUTION.md`](documentation/TEAM_CONTRIBUTION.md)):

| Member | GitHub ID | Owned Modules & Pages |
|---|---|---|
| **Hardik** | `hardikk4042` | Auth, Email OTP & Welcome Mail (`mail.service.js`), RBAC Middleware, Profile (`Account`, `EditProfilePage`), Admin **Manage Users CRUD** (`AdminUsers.jsx`, `/api/admin/users`), Security Jest Suites |
| **Harprabh Singh** | `Harprabh-singh` | Catalog Discovery (`Home`, `Search`, `CategoryListPage`, `CategoryPage`), Price/Category Filtering, Inventory Sync (`AdminProducts`, `AdminCategories`, `AdminInventory`, `AdminStores`), Catalog Jest Suites |
| **Hridayjit Singh Nanda** | `HridayjitNanda` | Live Order Tracking (`OrderTracking.jsx`, `Orders`, `OrderDetails`, `useOrderPolling`), `ProductDetails`, Wishlist, Store Manager Portal (`StoreDashboard`, `StoreOrders`, `StoreInventory`), MongoDB Reviews |
| **Harshvardhan** | `being-hv` | AI Engine (`/api/ai/*`, Cart Toast & Smart Search), Multi-Option Checkout & Coupon Validation (`/cart`, `/checkout`, `/api/coupons`), Addresses & Geocoding, UI Design System, Live Admin Dashboard, Neon Adapter & Vercel Production Deployment |

---

## 📚 Documentation

- **Presentation Deck:** [`documentation/QuickKart.pptx`](documentation/QuickKart.pptx)
- **Team Contribution Matrix:** [`documentation/TEAM_CONTRIBUTION.md`](documentation/TEAM_CONTRIBUTION.md)
- **Architecture & PRD:** [`architecture(1) (1).md`](architecture(1)%20(1).md) · [`prd(1).md`](prd(1).md) · [`docs/`](docs/README.md)

---

## 📝 License

Licensed under the **MIT License**.

<div align="center">

⚡ **QuickKart** — Built by **Hardik**, **Harprabh Singh**, **Hridayjit Singh Nanda**, and **Harshvardhan**

Live at **[https://quickkart-wine.vercel.app](https://quickkart-wine.vercel.app)**

</div>
