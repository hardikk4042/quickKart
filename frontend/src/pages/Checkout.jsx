// src/pages/Checkout.jsx
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MapPin,
  CreditCard,
  CheckCircle,
  ChevronRight,
  Home,
  Briefcase,
  Plus,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { useCart } from '@hooks/useCart';
import { orderAPI } from '@services/order.api';
import { productAPI } from '@services/product.api';
import useCartStore from '@store/cartStore';
import useLocationStore from '@store/locationStore';
import useAuthStore from '@store/authStore';
import toast from 'react-hot-toast';

const STEPS = [
  { id: 1, label: 'Address', icon: MapPin },
  { id: 2, label: 'Payment', icon: CreditCard },
  { id: 3, label: 'Review',  icon: CheckCircle },
];

const PAYMENT_METHODS = [
  {
    id: 'COD',
    label: 'Cash on Delivery (COD)',
    icon: '💵',
    sub: 'Payable on delivery — cash or UPI to our delivery partner at your doorstep',
  },
];

function createOrderRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `qk_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export default function Checkout() {
  const navigate = useNavigate();
  const { items, subtotal, deliveryFee, couponDiscount, total, coupon, clearCart } = useCart();
  const syncProduct = useCartStore((s) => s.syncProduct);
  const { addresses, selectedAddress, setSelectedAddress, fetchAddresses, addAddress, isLoading: addrLoading } = useLocationStore();
  const { isLoggedIn } = useAuthStore();

  const [step, setStep] = useState(1);
  const [payMethod, setPayMethod] = useState('COD');
  const [placing, setPlacing] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [checkoutError, setCheckoutError] = useState(null);
  const [syncingCart, setSyncingCart] = useState(false);

  // Stable order-request identifier per checkout payload so repeated clicks/retries cannot duplicate orders
  const cartFingerprint = useMemo(
    () =>
      JSON.stringify({
        addressId: selectedAddress?.id || null,
        coupon: coupon || null,
        items: items.map((i) => ({ id: i.id, qty: i.quantity, price: i.price })),
      }),
    [selectedAddress?.id, coupon, items]
  );
  const [idempotencyKey, setIdempotencyKey] = useState(() => createOrderRequestId());

  useEffect(() => {
    setIdempotencyKey(createOrderRequestId());
    setCheckoutError(null);
  }, [cartFingerprint]);

  // Quick inline address creation form for Step 1
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [savingAddr, setSavingAddr] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    line1: '',
    line2: '',
    city: '',
    state: '',
    pincode: '',
  });

  useEffect(() => {
    document.title = 'Checkout — QuickKart';
    if (!isLoggedIn) {
      navigate('/login?redirect=/checkout', { replace: true });
      return;
    }
    if (items.length === 0 && !orderPlaced) {
      navigate('/cart', { replace: true });
      return;
    }
    fetchAddresses();
  }, [isLoggedIn, items.length, orderPlaced, navigate, fetchAddresses]);

  if (!isLoggedIn || (items.length === 0 && !orderPlaced)) {
    return null;
  }

  const handleSaveNewAddress = async (e) => {
    e.preventDefault();
    if (!addrForm.line1.trim() || !addrForm.city.trim() || !addrForm.state.trim() || !addrForm.pincode.trim()) {
      toast.error('Please fill in address line, city, state, and pincode.');
      return;
    }
    setSavingAddr(true);
    try {
      const created = await addAddress({
        label: addrForm.label.trim() || 'Home',
        line1: addrForm.line1.trim(),
        line2: addrForm.line2.trim() || null,
        city: addrForm.city.trim(),
        state: addrForm.state.trim(),
        pincode: addrForm.pincode.trim(),
        country: 'India',
        isDefault: addresses.length === 0,
      });
      if (created) setSelectedAddress(created);
      setShowAddAddress(false);
      setAddrForm({ label: 'Home', line1: '', line2: '', city: '', state: '', pincode: '' });
      toast.success('Delivery address saved');
    } catch (err) {
      toast.error(err.message || 'Could not save address');
    } finally {
      setSavingAddr(false);
    }
  };

  const refreshCartFromServer = async () => {
    setSyncingCart(true);
    try {
      const latest = await Promise.all(items.map((item) => productAPI.getProduct(item.id)));
      latest.forEach((p) => {
        if (p) syncProduct(p);
      });
      setCheckoutError(null);
      setIdempotencyKey(createOrderRequestId());
      toast.success('Cart prices and availability updated. Review your total and retry.');
    } catch (err) {
      toast.error(err.message || 'Failed to refresh product details');
    } finally {
      setSyncingCart(false);
    }
  };

  const placeOrder = async () => {
    if (!selectedAddress?.id) {
      toast.error('Please select a saved delivery address');
      setStep(1);
      return;
    }

    setPlacing(true);
    setCheckoutError(null);
    try {
      const storeId = items.find((i) => i.storeId)?.storeId || undefined;
      const order = await orderAPI.createOrder({
        addressId: selectedAddress.id,
        ...(storeId ? { storeId } : {}),
        items: items.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
          expectedUnitPrice: Math.round(Number(item.price) * 100),
        })),
        paymentMethod: payMethod,
        couponCode: coupon || null,
        idempotencyKey,
      });

      // Clear cart ONLY after backend confirms creation
      setOrderPlaced(true);
      clearCart();
      toast.success('Order placed successfully!');
      navigate(`/order-confirmed/${order.id}`);
    } catch (err) {
      const msg = err.message || 'Failed to place order';
      setCheckoutError({
        code: err.error?.code || 'ORDER_ERROR',
        message: msg,
      });
      toast.error(msg);
    } finally {
      setPlacing(false);
    }
  };

  const formatAddressText = (addr) => {
    if (!addr) return '';
    return [addr.line1 || addr.house, addr.line2 || addr.street, addr.city, addr.state, addr.pincode]
      .filter(Boolean)
      .join(', ');
  };

  const StepIndicator = () => (
    <div className="flex items-center justify-center gap-0 mb-8">
      {STEPS.map((s, i) => (
        <div key={s.id} className="flex items-center">
          <div className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all
                           ${step >= s.id ? 'text-dark-900' : 'text-dark-400'}`}>
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold transition-all
                             ${step > s.id ? 'bg-green-500 text-white' : step === s.id ? 'bg-brand-500 text-dark-900' : 'bg-dark-100 text-dark-400'}`}>
              {step > s.id ? '✓' : s.id}
            </div>
            <span className="font-semibold text-sm hidden sm:block">{s.label}</span>
          </div>
          {i < STEPS.length - 1 && (
            <div className={`w-8 h-0.5 transition-all ${step > s.id ? 'bg-green-500' : 'bg-dark-100'}`} />
          )}
        </div>
      ))}
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8">
      <h1 className="text-2xl font-bold text-dark-900 mb-2">Checkout</h1>
      <p className="text-sm text-dark-400 mb-6">Complete your Cash on Delivery order in a few simple steps</p>

      <StepIndicator />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main step content */}
        <div className="lg:col-span-2">
          {/* Step 1 — Address */}
          {step === 1 && (
            <div className="bg-white rounded-3xl shadow-card p-6 animate-fade-in">
              <h2 className="font-bold text-dark-900 text-lg mb-5 flex items-center gap-2">
                <MapPin size={20} className="text-brand-500" /> Delivery Address
              </h2>

              {addrLoading ? (
                <div className="py-8 text-center text-sm text-dark-400">Loading saved addresses...</div>
              ) : (
                <div className="space-y-3 mb-5">
                  {addresses.map((addr) => {
                    const isSelected = selectedAddress?.id === addr.id;
                    const Icon = addr.label === 'Home' ? Home : addr.label === 'Work' ? Briefcase : MapPin;
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => setSelectedAddress(addr)}
                        className={`w-full flex items-start gap-4 p-4 rounded-2xl border-2 text-left transition-all
                                    ${isSelected ? 'border-brand-500 bg-brand-50' : 'border-dark-100 hover:border-brand-300'}`}
                      >
                        <div className={`p-2 rounded-xl flex-shrink-0 ${isSelected ? 'bg-brand-500' : 'bg-dark-100'}`}>
                          <Icon size={16} className={isSelected ? 'text-dark-900' : 'text-dark-500'} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="font-semibold text-sm text-dark-900">{addr.label}</span>
                            {addr.isDefault && (
                              <span className="text-xs bg-brand-100 text-brand-700 px-2 py-0.5 rounded-full">Default</span>
                            )}
                          </div>
                          <p className="text-xs text-dark-500 mt-0.5">{formatAddressText(addr)}</p>
                        </div>
                        {isSelected && <CheckCircle size={18} className="text-brand-500 flex-shrink-0" />}
                      </button>
                    );
                  })}

                  {addresses.length === 0 && !showAddAddress && (
                    <p className="text-sm text-dark-500 bg-dark-50 rounded-2xl p-4">
                      You do not have any saved addresses yet. Add one below to continue.
                    </p>
                  )}

                  {!showAddAddress ? (
                    <button
                      type="button"
                      onClick={() => setShowAddAddress(true)}
                      className="w-full flex items-center gap-3 p-4 rounded-2xl border-2 border-dashed border-dark-200 hover:border-brand-400 text-dark-500 hover:text-dark-900 transition-all text-sm font-medium"
                    >
                      <Plus size={16} /> Add New Address
                    </button>
                  ) : (
                    <form onSubmit={handleSaveNewAddress} className="p-4 rounded-2xl border border-dark-200 bg-dark-50 space-y-3">
                      <p className="text-sm font-bold text-dark-900">New Delivery Address</p>
                      <div className="flex gap-2">
                        {['Home', 'Work', 'Other'].map((lbl) => (
                          <button
                            key={lbl}
                            type="button"
                            onClick={() => setAddrForm({ ...addrForm, label: lbl })}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                              addrForm.label === lbl
                                ? 'bg-dark-900 text-white border-dark-900'
                                : 'bg-white text-dark-600 border-dark-200'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={addrForm.line1}
                        onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
                        placeholder="House / Flat No., Street, Area *"
                        className="input text-sm"
                        required
                      />
                      <input
                        type="text"
                        value={addrForm.line2}
                        onChange={(e) => setAddrForm({ ...addrForm, line2: e.target.value })}
                        placeholder="Landmark (Optional)"
                        className="input text-sm"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={addrForm.city}
                          onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                          placeholder="City *"
                          className="input text-sm"
                          required
                        />
                        <input
                          type="text"
                          value={addrForm.state}
                          onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                          placeholder="State *"
                          className="input text-sm"
                          required
                        />
                        <input
                          type="text"
                          value={addrForm.pincode}
                          onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                          placeholder="Pincode *"
                          className="input text-sm"
                          required
                        />
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setShowAddAddress(false)} className="btn-secondary flex-1 py-2 text-xs">
                          Cancel
                        </button>
                        <button type="submit" disabled={savingAddr} className="btn-primary flex-1 py-2 text-xs">
                          {savingAddr ? 'Saving...' : 'Save Address'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setStep(2)}
                disabled={!selectedAddress?.id}
                className="btn-primary w-full py-3 text-base disabled:opacity-50"
              >
                Continue to Payment <ChevronRight size={16} className="inline" />
              </button>
            </div>
          )}

          {/* Step 2 — Payment */}
          {step === 2 && (
            <div className="bg-white rounded-3xl shadow-card p-6 animate-fade-in">
              <h2 className="font-bold text-dark-900 text-lg mb-5 flex items-center gap-2">
                <CreditCard size={20} className="text-brand-500" /> Payment Method
              </h2>
              <div className="space-y-3 mb-4">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPayMethod(pm.id)}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all
                                ${payMethod === pm.id ? 'border-brand-500 bg-brand-50' : 'border-dark-100 hover:border-brand-300'}`}
                  >
                    <span className="text-2xl">{pm.icon}</span>
                    <div className="flex-1">
                      <p className="font-semibold text-sm text-dark-900">{pm.label}</p>
                      <p className="text-xs text-dark-500">{pm.sub}</p>
                    </div>
                    <div className={`w-5 h-5 rounded-full border-2 transition-all flex-shrink-0
                                     ${payMethod === pm.id ? 'border-brand-500 bg-brand-500' : 'border-dark-300'}`}>
                      {payMethod === pm.id && <div className="w-full h-full rounded-full bg-dark-900 scale-50" />}
                    </div>
                  </button>
                ))}
              </div>
              <p className="text-xs text-dark-400 bg-dark-50 rounded-xl p-3 mb-5">
                Online payment methods (UPI/Card) are currently disabled until gateway credentials are configured. Orders are payable on delivery.
              </p>
              <div className="flex gap-3">
                <button type="button" onClick={() => setStep(1)} className="btn-secondary flex-1 py-3">Back</button>
                <button type="button" onClick={() => setStep(3)} className="btn-primary flex-1 py-3">
                  Review Order <ChevronRight size={16} className="inline" />
                </button>
              </div>
            </div>
          )}

          {/* Step 3 — Review */}
          {step === 3 && (
            <div className="bg-white rounded-3xl shadow-card p-6 space-y-5 animate-fade-in">
              <h2 className="font-bold text-dark-900 text-lg flex items-center gap-2">
                <CheckCircle size={20} className="text-brand-500" /> Order Review
              </h2>

              {checkoutError && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700 space-y-2" role="alert">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={18} className="text-red-500 flex-shrink-0 mt-0.5" />
                    <p className="font-medium">{checkoutError.message}</p>
                  </div>
                  {(checkoutError.code === 'PRICE_CHANGED' || checkoutError.code === 'INSUFFICIENT_STOCK') && (
                    <button
                      type="button"
                      onClick={refreshCartFromServer}
                      disabled={syncingCart}
                      className="inline-flex items-center gap-1.5 text-xs font-bold bg-white border border-red-300 text-red-700 px-3 py-1.5 rounded-xl hover:bg-red-100"
                    >
                      <RefreshCw size={12} className={syncingCart ? 'animate-spin' : ''} />
                      {syncingCart ? 'Updating...' : 'Refresh Latest Prices & Stock'}
                    </button>
                  )}
                </div>
              )}

              {/* Items */}
              <div>
                <p className="text-sm font-semibold text-dark-700 mb-3">Items ({items.length})</p>
                <div className="space-y-2">
                  {items.map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                      <img src={item.image} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                      <p className="text-sm text-dark-700 flex-1 truncate">{item.name}</p>
                      <span className="text-sm font-semibold">×{item.quantity}</span>
                      <span className="text-sm font-bold text-dark-900 w-16 text-right">₹{item.price * item.quantity}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Address */}
              <div className="pt-4 border-t border-dark-50">
                <p className="text-sm font-semibold text-dark-700 mb-1">Delivery to</p>
                <p className="text-sm text-dark-500">
                  <span className="font-medium text-dark-700">{selectedAddress?.label}:</span> {formatAddressText(selectedAddress)}
                </p>
              </div>

              {/* Payment */}
              <div className="pt-4 border-t border-dark-50">
                <p className="text-sm font-semibold text-dark-700 mb-1">Payment</p>
                <p className="text-sm text-dark-600 font-medium">Cash on Delivery — Payable on delivery (₹{total})</p>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setStep(2)} className="btn-secondary flex-1 py-3">Back</button>
                <button type="button" onClick={placeOrder} disabled={placing} className="btn-primary flex-1 py-3 text-base">
                  {placing ? (
                    <span className="flex items-center gap-2 justify-center">
                      <span className="w-4 h-4 border-2 border-dark-900 border-t-transparent rounded-full animate-spin" />
                      Placing...
                    </span>
                  ) : `Place COD Order · ₹${total}`}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Order Summary sidebar */}
        <div className="bg-white rounded-3xl shadow-card p-5 h-fit sticky top-20">
          <h3 className="font-bold text-dark-900 mb-4">Order Summary</h3>
          <div className="space-y-2 text-sm mb-4">
            {items.slice(0, 3).map((i) => (
              <div key={i.id} className="flex justify-between text-dark-600">
                <span className="truncate mr-2">{i.name} ×{i.quantity}</span>
                <span className="flex-shrink-0">₹{i.price * i.quantity}</span>
              </div>
            ))}
            {items.length > 3 && <p className="text-xs text-dark-400">+{items.length - 3} more items</p>}
          </div>
          <div className="space-y-2 pt-3 border-t border-dark-100 text-sm">
            <div className="flex justify-between text-dark-600"><span>Subtotal</span><span>₹{subtotal}</span></div>
            <div className="flex justify-between text-dark-600">
              <span>Delivery</span>
              <span className={deliveryFee === 0 ? 'text-green-600' : ''}>
                {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
              </span>
            </div>
            {couponDiscount > 0 && <div className="flex justify-between text-green-600"><span>Coupon</span><span>-₹{couponDiscount}</span></div>}
            <div className="flex justify-between font-bold text-dark-900 text-base pt-2 border-t border-dark-100">
              <span>Payable on delivery</span><span>₹{total}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-4 bg-green-50 rounded-xl px-3 py-2">
            <span className="text-green-500">⚡</span>
            <span className="text-xs text-green-700 font-medium">Delivery in 15–25 minutes</span>
          </div>
        </div>
      </div>
    </div>
  );
}
