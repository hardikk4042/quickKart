# QuickKart: [deployed here](https://quickkart-wine.vercel.app)

![React](https://img.shields.io/badge/REACT-18+-1F2937?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/VITE-8.2+-1F2937?style=for-the-badge&logo=vite&logoColor=FFD62E)
![Tailwind CSS](https://img.shields.io/badge/TAILWIND%20CSS-3.4+-0F172A?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)
![Node.js](https://img.shields.io/badge/NODE.JS-20+-111827?style=for-the-badge&logo=node.js&logoColor=5FA04E)
![Express](https://img.shields.io/badge/EXPRESS-4.21+-111827?style=for-the-badge&logo=express&logoColor=FFFFFF)
![Prisma](https://img.shields.io/badge/PRISMA-7.9+-0F172A?style=for-the-badge&logo=prisma&logoColor=FFFFFF)
![Neon PostgreSQL](https://img.shields.io/badge/POSTGRESQL-NEON%20WS-0B1120?style=for-the-badge&logo=postgresql&logoColor=60A5FA)
![Jest](https://img.shields.io/badge/JEST-29.7%20(120%20UNIT%20TESTS)-1F2937?style=for-the-badge&logo=jest&logoColor=C21325)
![Vercel](https://img.shields.io/badge/VERCEL-LIVE-000000?style=for-the-badge&logo=vercel&logoColor=FFFFFF)

**QuickKart** is a production-ready, full-stack quick-commerce platform engineered for 10–20 minute hyperlocal delivery. The core architecture combines a **Node.js + Express** transactional backend deployed as **Vercel Serverless Functions**, **Neon Serverless PostgreSQL** over WebSockets via **Prisma 7**, **HMAC-SHA256 Email OTP authentication**, a **3-tier AI recommendation and recipe-search engine** (Google Gemini, Hugging Face, and PostgreSQL fallback), and a refined **React + Vite** storefront featuring role-based Admin, Store Manager, and Delivery Partner consoles.

---

## Live Endpoints

| Surface | URL | Notes |
|---|---|---|
| **Web Application** | [https://quickkart-wine.vercel.app](https://quickkart-wine.vercel.app) | Editorial storefront, checkout, live tracking, admin & store portals |
| **API Health Check** | [`https://quickkart-wine.vercel.app/health`](https://quickkart-wine.vercel.app/health) | Returns live serverless Express uptime status |
| **Source Repository** | [`https://github.com/hardikk4042/quickKart`](https://github.com/hardikk4042/quickKart) | Monorepo (`frontend/`, `backend/`, `api/`, `documentation/`) |

---

## System Architecture

```mermaid
flowchart LR
    Client["React 18 + Vite 8 + Zustand"] -->|HTTPS /api/*| Edge["Vercel Edge & Rewrites"]
    Edge -->|Static Assets| SPA["frontend/dist"]
    Edge -->|API & Health| Fn["api/index.js Serverless Express"]
    Fn --> Auth["Auth · JWT · Gmail SMTP OTP"]
    Fn --> Core["Catalog · Cart · Coupons · Checkout"]
    Fn --> Ops["Admin CRUD · Store Ops · Tracking"]
    Fn --> AI["AI Service"]
    AI -->|1. Primary| Gemini["Google Gemini API"]
    AI -->|2. Secondary| HF["Hugging Face Router"]
    AI -->|3. Deterministic Fallback| Neon
    Auth & Core & Ops --> Neon[("Neon PostgreSQL (Prisma 7 WS)")]
    Fn -.->|Optional Reviews| Mongo[("MongoDB")]
```

---

## Key Capabilities

### 1. Customer Storefront & Smarter Discovery
- **Editorial UI & Product Inspection:** Minimalist white surface with glowing multi-image `ProductCard` previews (`2–3` verified product photos per SKU), portal expansion transition, centered Blinkit-style product details, nutrition breakdown, and similar-product recommendations.
- **URL-Synced Search & Category Filters (`/search`, `/category/:slug`):** Supports parent/subcategory chip selection, validated min/max rupee ranges, sorting (`relevance`, `price_asc`, `price_desc`, `rating`, `discount`), debounced live catalog autocomplete, and pagination.
- **Persistent Cart & Database Coupons (`/cart`):** Real-time subtotal computation, free-delivery threshold meter (`INR 399`), and live PostgreSQL coupon validation (`WELCOME50`, `SAVE100`, `FREESHIP`, `SAVE20`).

### 2. Non-Chatbot AI Engine (`/api/ai`)
Built as embedded shopping intelligence rather than a conversational widget:
- **Smart Cart Pairings (`POST /api/ai/cart-suggestions`):** Triggers contextual *"Goes Well With"* toast additions and the *"Complete Your Basket"* bar on `/cart` (e.g., Milk -> Bread, Eggs, Butter), factoring in basket items and the free-delivery gap.
- **Natural-Language & Recipe Search (`GET /api/ai/search`):** Parses meal, recipe, and budget intent queries such as *"ingredients for pasta"*, *"breakfast combo"*, or *"snacks under ₹200"* into structured keywords and rupee caps.
- **Resilient 3-Tier Execution:** Routes primarily to Google Gemini (`2.5s` timeout), falls back to Hugging Face Inference if unavailable, and falls back deterministically to PostgreSQL order co-occurrence + culinary pairing rules so requests never stall.

### 3. Authentication, Email OTP & Security
- **Two-Step Verification (`POST /api/auth/register`, `/login`, `/verify-otp`, `/resend-otp`):** Credentials are verified with `bcryptjs`, followed by a `6-digit` HMAC-SHA256 Email OTP challenge (`5 min` expiry, max `5` attempts, `60s` resend cooldown) dispatched via **Nodemailer + Gmail SMTP**.
- **Welcome Email:** Dispatched automatically upon verifying a new account's registration OTP.
- **RBAC & Rate Limiting:** Fixed-window rate limiters on auth/OTP routes and strict role authorization (`CUSTOMER`, `ADMIN`, `STORE_MANAGER`, `DELIVERY_PARTNER`) across client and server routes.

### 4. Transactional Checkout & Live Order Progress
- **Multi-Option Sandbox Payment Suite (`/checkout`):** Supports **UPI**, **Card**, **Wallet**, **Net Banking**, and **COD**, paired with saved address CRUD and OpenStreetMap Nominatim geocoding.
- **Server-Side Order Validation (`POST /api/orders`):** Enforces Zod schema validation, `idempotencyKey` deduplication before stock touch, address ownership verification, active-item & unit-price drift checks, server-recomputed totals, and atomic SQL inventory reservation (`quantityOnHand - quantityReserved >= qty`) inside a single Prisma transaction.
- **Live Order Tracking (`/track/:id`):** Auto-polls `GET /api/orders/:id/track` every `6s` while active, displaying timestamped `OrderStatusHistory` transitions (`CONFIRMED -> PACKING -> READY_FOR_PICKUP -> OUT_FOR_DELIVERY -> DELIVERED`), dynamic ETA, and assigned rider details.

### 5. Database-Backed Admin, Store & Delivery Portals
Every operational module is wired directly to Neon PostgreSQL with zero placeholder screens or mock datasets:
- **Admin Dashboard (`/admin`):** Real-time KPIs, 7-day revenue & order volume chart, category SKU breakdown, and live recent orders feed (`GET /api/admin/dashboard`).
- **Admin User Management (`/admin/users`):** Full **List, Search, Role Filter, Add, Update, Suspend/Activate, and Delete** workflows (`GET/POST/PATCH/DELETE /api/admin/users`) with self-account deletion guards.
- **Catalog, Store & Delivery Operations:** Order lifecycle controls (`/admin/orders`, `/store/orders`), store-scoped inventory adjustments (`/admin/inventory`, `/store/inventory`), category/store CRUD, and rider availability console (`/delivery`).

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 8.2, Tailwind CSS 3.4, React Router 7, Zustand 5, Axios, Recharts 3, Lucide React, react-hot-toast, canvas-confetti |
| **Backend** | Node.js 20+, Express 4.21, Zod 3, JSON Web Token (`jsonwebtoken`), `bcryptjs`, `helmet`, `morgan`, Nodemailer 10 |
| **Database & ORM** | Neon Serverless PostgreSQL + Prisma 7.9 (`@prisma/adapter-neon` over WebSockets), MongoDB + Mongoose 9 (post-delivery reviews) |
| **AI Providers** | Google Gemini API, Hugging Face Inference Router, PostgreSQL order co-purchase & rule fallback |
| **Testing & Tooling** | Jest 29.7 (14 unit suites / 120 tests + 59 integration tests), Supertest 7.1, Vercel CLI (`vercel.json` + `api/index.js`) |

---

## Repository Structure

```text
quickKart/
├── api/
│   └── index.js                     # Vercel Serverless entry wrapping Express app
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma            # Relational PostgreSQL schema (Users, Orders, Inventory, Coupons, etc.)
│   │   └── seed.js                  # Catalog, dark stores, inventory & role accounts seed
│   ├── src/
│   │   ├── config/                  # env, Neon WebSocket Prisma singleton, MongoDB, logger
│   │   ├── middleware/              # authenticate, authorize RBAC, Zod validate, rateLimit, error handler
│   │   └── modules/
│   │       ├── admin/               # Live dashboard aggregations & Admin Users CRUD
│   │       ├── addresses/           # Saved addresses & Nominatim reverse/forward geocoding
│   │       ├── ai/                  # Gemini -> Hugging Face -> PostgreSQL AI engine
│   │       ├── auth/                # Register, Login, Email OTP, Welcome Mail & JWT issuance
│   │       ├── categories/          # Category hierarchy & slug queries
│   │       ├── coupons/             # Coupon listing & checkout validation
│   │       ├── delivery/            # Delivery partner routes
│   │       ├── inventory/           # Multi-store stock tracking & optimistic updates
│   │       ├── orders/              # Idempotent transactional checkout & tracking lifecycle
│   │       ├── products/            # Catalog CRUD, multi-filter search & similar items
│   │       ├── reviews/             # MongoDB customer reviews API
│   │       ├── storeManager/        # Store-scoped fulfillment & stock APIs
│   │       ├── stores/              # Dark store management
│   │       └── users/               # Authenticated user profile endpoints
│   └── tests/
│       ├── unit/                    # 14 Jest unit test suites (120 tests, incl. 5-per-member suites)
│       └── integration/             # Supertest HTTP + PostgreSQL integration suites
├── frontend/
│   └── src/
│       ├── admin/                   # AdminLayout, AdminDashboard, AdminUsers, Orders, Products, Categories, Inventory, Stores
│       ├── components/              # Navbar, BottomNav, SearchBar, ProductCard, ProductPortalOverlay, CartSuggestionsToast
│       ├── delivery/                # DeliveryDashboard
│       ├── hooks/                   # useAuth, useCart, useSocket (6s polling hook)
│       ├── pages/                   # Home, Search, CategoryListPage, CategoryPage, ProductDetails, Cart, Checkout, OrderTracking, Orders, Account, Login, Register
│       ├── routes/                  # Role-protected router guards
│       ├── services/                # Axios service clients (/api/*)
│       ├── store/                   # Zustand global state (auth, cart, wishlist, location, ui)
│       └── storeManager/            # StoreLayout, StoreDashboard, StoreOrders, StoreProducts, StoreInventory
├── documentation/
│   ├── QuickKart.pptx               # Project presentation deck
│   ├── TEAM_CONTRIBUTION.md         # 4-member ownership breakdown across every page & API
│   ├── FINALE_SIGNOFF.md            # Release sign-off log
│   └── README.md
├── docs/                            # Technical reference notes
├── package.json                     # Root convenience scripts (test, test:unit, test:int, build)
└── vercel.json                      # Vercel build, output & /api routing rules
```

---

## Local Development Setup

### Prerequisites
- **Node.js `>= 20.x`** (`20.x` or `22.x` recommended for Prisma 7) and **npm**
- A **Neon PostgreSQL** database URL (`DATABASE_URL`)
- Gmail SMTP App Password for sending registration welcome emails and 6-digit login OTPs

### 1. Backend API

```bash
git clone https://github.com/hardikk4042/quickKart.git
cd quickKart/backend
npm install
```

Create `backend/.env`:

```env
PORT=3000
NODE_ENV="development"
CORS_ORIGIN="http://localhost:5173"

DATABASE_URL="postgresql://<user>:<password>@<neon-host>/neondb?sslmode=require"
JWT_SECRET="<strong-jwt-secret>"
JWT_EXPIRES_IN="7d"

OTP_DIGEST_KEY="<long-random-hmac-secret>"
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=465
SMTP_SECURE="true"
SMTP_USER="<your-email@gmail.com>"
SMTP_PASS="<gmail-16-char-app-password>"
SMTP_FROM="QuickKart <your-email@gmail.com>"

# Optional AI keys (falls back automatically to PostgreSQL rules if omitted)
GEMINI_API_KEY="<your-gemini-api-key>"
GEMINI_MODEL="gemini-2.5-flash"
HF_API_KEY="<your-huggingface-token>"
```

Generate the Prisma client and start the backend:

```bash
npx prisma generate
npm run dev
```

### 2. Frontend Client

In a separate terminal:

```bash
cd quickKart/frontend
npm install
npm run dev
```

Open **`http://localhost:5173`**. Vite proxies `/api` traffic to `http://localhost:3000` during local development.

---

## Automated Testing (Jest)

Unit and integration suites can be executed from the **`quickKart/` root** or inside **`quickKart/backend/`**:

```bash
# Run all 14 unit suites (120 unit tests)
npm run test:unit

# Run dedicated 5-test suites (one per team member = 20 parameter-sensitive tests)
cd backend
npx jest tests/unit/team-hardik.authUsers.test.js
npx jest tests/unit/team-harprabh.catalogFilters.test.js
npx jest tests/unit/team-hridayjit.trackingReviews.test.js
npx jest tests/unit/team-harshvardhan.aiCheckout.test.js

# Run Supertest route integration suites (59 tests)
npm run test:int
```

| Suite | Coverage Focus | Cases |
|---|---|---|
| `team-hardik.authUsers.test.js` | Hardik (`hardikk4042`) — Auth & Admin User Management CRUD | 5 |
| `team-harprabh.catalogFilters.test.js` | Harprabh (`Harprabh-singh`) — Catalog Search, Categories & Filters | 5 |
| `team-hridayjit.trackingReviews.test.js` | Hridayjit (`HridayjitNanda`) — Order Tracking Transitions & Reviews | 5 |
| `team-harshvardhan.aiCheckout.test.js` | Harshvardhanam (`being-hv`) — Checkout Validation, Pricing & AI Engine | 5 |
| `adminUsers.service.test.js` · `ai.service.test.js` | Admin User Service & AI Suggestions / Smart Search | 11 |
| `auth.service.test.js` · `authorization.middleware.test.js` | Register/Login OTP, RBAC roles & ownership checks | 26 |
| `product.service.test.js` · `category.service.test.js` · `addresses.service.test.js` · `users.service.test.js` · `review.service.test.js` · `rateLimit.middleware.test.js` | Catalog, Geocode/Addresses, Profile, Reviews & Rate Limiting | 63 |

---

## Team Contribution

All customer screens, admin/store portals, backend services, and test suites are distributed across our 4-member team (details in [`documentation/TEAM_CONTRIBUTION.md`](documentation/TEAM_CONTRIBUTION.md)):

| Member | GitHub | Core Ownership |
|---|---|---|
| **Hardik** | [`@hardikk4042`](https://github.com/hardikk4042) | Authentication, Email OTP & Welcome Mail, RBAC Middleware, Profile Pages, **Admin User Management CRUD** (`/admin/users`, `/api/admin/users`), Security Jest Suites |
| **Harprabh Singh** | [`@Harprabh-singh`](https://github.com/Harprabh-singh) | Catalog Discovery (`/search`, `/category`, `Home`), Price & Category Filters, Multi-Store Inventory (`AdminProducts`, `AdminCategories`, `AdminInventory`, `AdminStores`) |
| **Hridayjit Singh Nanda** | [`@HridayjitNanda`](https://github.com/HridayjitNanda) | Live Order Tracking (`OrderTracking.jsx`, `useOrderPolling`), `ProductDetails`, `Wishlist`, Store Manager Portal (`/store/*`), MongoDB Reviews |
| **Harshvardhanam** | [`@being-hv`](https://github.com/being-hv) | AI Engine (`/api/ai/*`), Multi-Option Checkout & Coupon Validation (`/cart`, `/checkout`, `/api/coupons`), Addresses & Geocoding, UI Design System, Live Admin Dashboard, Neon WS Adapter & Vercel Production Deployment |

---

## Documentation

- **Presentation Deck:** [`documentation/QuickKart.pptx`](documentation/QuickKart.pptx)
- **Team Contribution Matrix:** [`documentation/TEAM_CONTRIBUTION.md`](documentation/TEAM_CONTRIBUTION.md)
- **Architecture Specification:** [`architecture(1) (1).md`](architecture(1)%20(1).md)
- **Product Requirements Document:** [`prd(1).md`](prd(1).md)

---

## License

Released under the **MIT License**.
