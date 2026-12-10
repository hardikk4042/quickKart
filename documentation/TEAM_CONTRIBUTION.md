# QuickKart — 4-Member Team Contribution & Feature Ownership Matrix

Every single customer page, admin/store/delivery screen, backend module, and database feature is assigned across the **4 team members** with zero unassigned routes or modules.

---

## 1. Hardik — Authentication, Security, Email OTP & Admin User Management
**Owns the full identity lifecycle, email delivery, and RBAC foundation:**
- **Frontend Pages & Components:**
  - `Login.jsx` — Email + password sign-in followed by 6-digit Email OTP verification
  - `Register.jsx` — Customer registration + OTP verification challenge screen
  - `Account.jsx` & `EditProfilePage.jsx` — Profile view/edit and session management
  - `ProtectedRoute.jsx` — Role-guarded client routing (`CUSTOMER`, `ADMIN`, `STORE_MANAGER`, `DELIVERY_PARTNER`)
  - `admin/AdminUsers.jsx` — Admin panel **Manage Users** CRUD (List, Search/Filter, Add, Update role/status, Delete)
- **Backend Modules (`backend/src/modules/`):**
  - `auth/` (`auth.service.js`, `auth.controller.js`, `auth.repository.js`, `auth.validation.js`, `mail.service.js`) — Bcrypt password hashing, JWT issuance, HMAC-SHA256 Email OTP challenge, Welcome Email on registration, Login OTP Email via Gmail SMTP/Nodemailer
  - `users/` — `GET /api/users/me`, `PATCH /api/users/me`
  - `admin/` — `/api/admin/users` (List, Create, Update, Delete) & `/api/admin/dashboard`
  - `middleware/` — `auth.middleware.js`, `role.middleware.js` (`authorize`, `authorizeOwnership`), `rateLimit.middleware.js`
- **Jest Coverage:** `tests/unit/auth.service.test.js`, `tests/unit/users.service.test.js`, `tests/unit/authorization.middleware.test.js`, `tests/unit/rateLimit.middleware.test.js`, `tests/unit/adminUsers.service.test.js`

---

## 2. Harprabh Singh — Smarter Discovery, Catalog, Categories & Store Inventory
**Owns product discovery, category hierarchy, price/sort filtering, and dark-store inventory:**
- **Frontend Pages & Components:**
  - `Home.jsx` & `HeroBanner.jsx` — Storefront landing & category/featured sections
  - `CategoryListPage.jsx` & `CategoryPage.jsx` — Parent categories, subcategory chips (`?sub=...`), price range & sort filters
  - `Search.jsx` & `SearchBar.jsx` — Live catalog autocomplete, rupee price-range validation, sorting, pagination
  - `CategoryCard.jsx`, `ProductSection.jsx`, `SkeletonLoader.jsx`, `EmptyState.jsx`
  - `admin/AdminProducts.jsx`, `admin/AdminCategories.jsx`, `admin/AdminInventory.jsx`, `admin/AdminStores.jsx`
- **Backend Modules (`backend/src/modules/`):**
  - `products/` & `categories/` — Dynamic filtering (`minPrice`, `maxPrice`, `categorySlug`, `sort`, pagination)
  - `stores/` & `inventory/` — Dark store stock levels & availability status (`AVAILABLE`, `LOW_STOCK`, `OUT_OF_STOCK`)
- **Jest Coverage:** `tests/unit/product.service.test.js`, `tests/unit/category.service.test.js`, `tests/integration/products.routes.test.js`

---

## 3. Hridayjit Singh Nanda — Live Order Tracking, Product Details, Reviews & Store Fulfillment
**Owns post-order experience, live tracking, product detail inspection, wishlists, and store manager portals:**
- **Frontend Pages & Components:**
  - `ProductDetails.jsx` & `ProductCard.jsx` — Multi-image gallery, rotating previews, portal entry, nutrition/details, similar items
  - `Orders.jsx`, `OrderDetails.jsx`, `OrderTracking.jsx` — Step-by-step lifecycle (`CONFIRMED → PACKING → READY_FOR_PICKUP → OUT_FOR_DELIVERY → DELIVERED`) with 6-second auto-polling (`hooks/useSocket.js`)
  - `Notifications.jsx`, `Wishlist.jsx`, `ReviewPage.jsx`, `Footer.jsx`, `BottomNav.jsx`, `Navbar.jsx`
  - `storeManager/` (`StoreLayout.jsx`, `StoreDashboard.jsx`, `StoreOrders.jsx`, `StoreProducts.jsx`, `StoreInventory.jsx`)
- **Backend Modules (`backend/src/modules/`):**
  - `orders/` (Tracking, Status History, Store Manager status transitions)
  - `storeManager/` — Store-scoped order & inventory operations
  - `reviews/` — MongoDB-backed post-delivery product reviews (`review.routes.js`, `review.service.js`, `review.model.js`)
- **Jest Coverage:** `tests/unit/review.service.test.js`, `tests/integration/orders.routes.test.js`

---

## 4. Harshvardhan — AI Intelligence, Cart, Multi-Option Checkout, UI System & Deployment
**Owns AI recommendations/search, transactional checkout, addresses/maps, admin overview, delivery console, and cloud deployment:**
- **Frontend Pages & Components:**
  - `Cart.jsx` & `components/cart/CartSuggestionsToast.jsx` — *"Goes Well With"* toast + *"Complete Your Basket"* AI pairing bar + live DB Coupon application (`/api/coupons`)
  - `Checkout.jsx` & `OrderConfirmation.jsx` — Multi-step checkout with saved addresses & simulated payment options (`UPI`, `CARD`, `WALLET`, `NET_BANKING`, `COD`)
  - `AddressesPage.jsx` & `LocationPicker.jsx` — Saved address CRUD + OpenStreetMap Nominatim geocoding
  - `admin/AdminLayout.jsx`, `admin/AdminDashboard.jsx`, `admin/AdminOrders.jsx`, `delivery/DeliveryDashboard.jsx`
  - `ProductPortalOverlay.jsx`, `index.css` — Awwwards white editorial UI, circle-out portal animation & glass styling
- **Backend Modules (`backend/src/modules/` & Infra):**
  - `ai/` (`ai.provider.js`, `ai.service.js`, `ai.repository.js`, `ai.controller.js`, `ai.routes.js`) — Non-chatbot AI Cart Pairings + Natural-Language Recipe Search (Gemini → Hugging Face → PostgreSQL fallback)
  - `orders/` (Transactional order creation, price tampering & `INSUFFICIENT_STOCK` validation, idempotency, simulated gateway persistence)
  - `addresses/` & `coupons/` — Address book + PostgreSQL coupon validation
  - `config/database.js`, `api/index.js`, `vercel.json` — Neon serverless WebSocket adapter (`PrismaNeon`) + Vercel deployment
- **Jest Coverage:** `tests/unit/addresses.service.test.js`, `tests/unit/ai.service.test.js`, `tests/integration/addresses.routes.test.js`
