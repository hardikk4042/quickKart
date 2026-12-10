// src/App.jsx
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';
import SplashScreen from '@components/common/SplashScreen';

// Layout
import Navbar from '@components/navbar/Navbar';
import BottomNav from '@components/navbar/BottomNav';
import Footer from '@components/common/Footer';
import LocationPicker from '@components/common/LocationPicker';
import CartSuggestionsToast from '@components/cart/CartSuggestionsToast';
import ProductPortalOverlay from '@components/common/ProductPortalOverlay';
import ProtectedRoute from '@routes/ProtectedRoute';

// Pages
import Home          from '@pages/Home';
import Search        from '@pages/Search';
import CategoryListPage from '@pages/CategoryListPage';
import CategoryPage  from '@pages/CategoryPage';
import ProductDetails from '@pages/ProductDetails';
import Cart          from '@pages/Cart';
import Checkout      from '@pages/Checkout';
import OrderConfirmation from '@pages/OrderConfirmation';
import OrderTracking from '@pages/OrderTracking';
import Orders        from '@pages/Orders';
import OrderDetails  from '@pages/OrderDetails';
import Wishlist      from '@pages/Wishlist';
import Login         from '@pages/Login';
import Register      from '@pages/Register';
import Account       from '@pages/Account';
import EditProfilePage from '@pages/EditProfilePage';
import AddressesPage from '@pages/AddressesPage';
import Notifications from '@pages/Notifications';
import ReviewPage    from '@pages/ReviewPage';
import NotFound      from '@pages/NotFound';

// Admin
import AdminLayout      from '@/admin/AdminLayout';
import AdminDashboard   from '@/admin/AdminDashboard';
import AdminProducts    from '@/admin/AdminProducts';
import AdminOrders      from '@/admin/AdminOrders';
import AdminStores      from '@/admin/AdminStores';
import AdminCategories  from '@/admin/AdminCategories';
import AdminInventory   from '@/admin/AdminInventory';
import AdminPlaceholder from '@/admin/AdminPlaceholder';

// Store Manager
import StoreLayout    from '@/storeManager/StoreLayout';
import StoreDashboard from '@/storeManager/StoreDashboard';
import StoreOrders    from '@/storeManager/StoreOrders';
import StoreProducts  from '@/storeManager/StoreProducts';
import StoreInventory from '@/storeManager/StoreInventory';

// Delivery
import DeliveryDashboard from '@/delivery/DeliveryDashboard';

function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Scroll to top"
      className="fixed bottom-24 md:bottom-6 left-4 z-30 glass rounded-full px-3.5 py-2 text-xs font-semibold text-dark-800
                 flex items-center gap-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.10)] hover:-translate-y-0.5 transition-transform duration-150"
    >
      <ArrowUp size={13} /> Top
    </button>
  );
}

// Layout wrapper for customer pages (with navbar + bottom nav + footer + smooth page transition)
function CustomerLayout({ children }) {
  const { pathname } = useLocation();
  return (
    <>
      <Navbar />
      <main key={pathname} className="min-h-screen bg-white page-enter">
        {children}
      </main>
      <Footer />
      <BottomNav />
      <ScrollToTopButton />
      <CartSuggestionsToast />
      <LocationPicker />
    </>
  );
}

function AppRoutes() {
  return (
    <Routes>
      {/* ── Customer Routes ─────────────────────────── */}
      <Route path="/" element={<CustomerLayout><Home /></CustomerLayout>} />
      <Route path="/search" element={<CustomerLayout><Search /></CustomerLayout>} />
      <Route path="/category" element={<CustomerLayout><CategoryListPage /></CustomerLayout>} />
      <Route path="/category/:slug" element={<CustomerLayout><CategoryPage /></CustomerLayout>} />
      <Route path="/product/:id" element={<CustomerLayout><ProductDetails /></CustomerLayout>} />
      <Route path="/cart" element={<CustomerLayout><Cart /></CustomerLayout>} />
      <Route path="/wishlist" element={<CustomerLayout><Wishlist /></CustomerLayout>} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/account" element={<CustomerLayout><Account /></CustomerLayout>} />
      <Route path="/account/edit" element={<CustomerLayout><ProtectedRoute><EditProfilePage /></ProtectedRoute></CustomerLayout>} />
      <Route path="/account/addresses" element={<CustomerLayout><ProtectedRoute><AddressesPage /></ProtectedRoute></CustomerLayout>} />
      <Route path="/notifications" element={<CustomerLayout><Notifications /></CustomerLayout>} />
      <Route path="/review/:orderId" element={<CustomerLayout><ReviewPage /></CustomerLayout>} />

      {/* Protected customer routes */}
      <Route path="/checkout" element={
        <CustomerLayout><ProtectedRoute><Checkout /></ProtectedRoute></CustomerLayout>
      } />
      <Route path="/order-confirmed/:id" element={
        <CustomerLayout><ProtectedRoute><OrderConfirmation /></ProtectedRoute></CustomerLayout>
      } />
      <Route path="/track/:id" element={
        <CustomerLayout><ProtectedRoute><OrderTracking /></ProtectedRoute></CustomerLayout>
      } />
      <Route path="/orders" element={
        <CustomerLayout><ProtectedRoute><Orders /></ProtectedRoute></CustomerLayout>
      } />
      <Route path="/orders/:id" element={
        <CustomerLayout><ProtectedRoute><OrderDetails /></ProtectedRoute></CustomerLayout>
      } />

      {/* ── Admin Routes ─────────────────────────────── */}
      <Route path="/admin" element={<ProtectedRoute requiredRole="admin"><AdminLayout /></ProtectedRoute>}>
        <Route index element={<AdminDashboard />} />
        <Route path="products"   element={<AdminProducts />} />
        <Route path="orders"     element={<AdminOrders />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="users"      element={<AdminPlaceholder title="Users"         icon="👥" />} />
        <Route path="inventory"  element={<AdminInventory />} />
        <Route path="coupons"    element={<AdminPlaceholder title="Coupons"       icon="🏷️" />} />
        <Route path="stores"     element={<AdminStores />} />
        <Route path="delivery"   element={<AdminPlaceholder title="Delivery Partners" icon="🛵" />} />
        <Route path="analytics"  element={<AdminPlaceholder title="Analytics"     icon="📊" />} />
        <Route path="settings"   element={<AdminPlaceholder title="Settings"      icon="⚙️" />} />
      </Route>

      {/* ── Store Manager Routes ────────────────────── */}
      <Route path="/store" element={<ProtectedRoute requiredRole="store_manager"><StoreLayout /></ProtectedRoute>}>
        <Route index element={<StoreDashboard />} />
        <Route path="orders"    element={<StoreOrders />} />
        <Route path="products"  element={<StoreProducts />} />
        <Route path="inventory" element={<StoreInventory />} />
      </Route>

      {/* ── Delivery Partner Routes ──────────────────── */}
      <Route path="/delivery" element={<ProtectedRoute requiredRole="delivery_partner"><DeliveryDashboard /></ProtectedRoute>} />

      {/* ── 404 ──────────────────────────────────────── */}
      <Route path="*" element={<CustomerLayout><NotFound /></CustomerLayout>} />
    </Routes>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(() => !sessionStorage.getItem('qk_splash_seen'));

  const handleSplashDone = () => {
    sessionStorage.setItem('qk_splash_seen', '1');
    setShowSplash(false);
  };

  return (
    <BrowserRouter>
      {/* Splash screen — only once per session for instant subsequent loads */}
      {showSplash && <SplashScreen onDone={handleSplashDone} />}

      <AppRoutes />
      <ProductPortalOverlay />
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            borderRadius: '12px',
            background: '#1A1A1A',
            color: '#fff',
            fontSize: '13px',
          },
        }}
      />
    </BrowserRouter>
  );
}
