// src/pages/Checkout.jsx
// Futuristic 3-step Checkout supporting Simulated UPI, Cards, Wallets, Net Banking & COD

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
  Smartphone,
  Wallet,
  Building2,
  Banknote,
  ShieldCheck,
  Sparkles,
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
    id: 'UPI',
    label: 'UPI Instant Pay',
    badge: 'FASTEST · SIMULATED',
    icon: Smartphone,
    sub: 'Google Pay, PhonePe, Paytm, BHIM or any UPI ID',
  },
  {
    id: 'CARD',
    label: 'Credit / Debit Card',
    badge: 'SIMULATED',
    icon: CreditCard,
    sub: 'Visa, Mastercard, RuPay with instant test auth',
  },
  {
    id: 'WALLET',
    label: 'QuickKart Pay & Wallets',
    badge: '₹2,500 BALANCE',
    icon: Wallet,
    sub: 'QuickKart Credits, Amazon Pay, Paytm Wallet',
  },
  {
    id: 'NET_BANKING',
    label: 'Net Banking',
    badge: 'SIMULATED',
    icon: Building2,
    sub: 'HDFC, ICICI, SBI, Axis, Kotak & 40+ banks',
  },
  {
    id: 'COD',
    label: 'Cash on Delivery (COD)',
    badge: 'PAY LATER',
    icon: Banknote,
    sub: 'Pay cash or scan UPI QR when your rider arrives',
  },
];

const UPI_APPS = ['GPay', 'PhonePe', 'Paytm', 'BHIM'];
const BANKS = ['HDFC Bank', 'ICICI Bank', 'SBI', 'Axis Bank', 'Kotak Mahindra', 'Yes Bank'];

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
  const { isLoggedIn, user } = useAuthStore();

  const [step, setStep] = useState(1);
  const [payMethod, setPayMethod] = useState('UPI');
  const [placing, setPlacing] = useState(false);
  const [simProcessing, setSimProcessing] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [checkoutError, setCheckoutError] = useState(null);
  const [syncingCart, setSyncingCart] = useState(false);

  // Simulated Payment Form State
  const [upiApp, setUpiApp] = useState('GPay');
  const [upiId, setUpiId] = useState('quickkart@okaxis');
  const [cardForm, setCardForm] = useState({
    number: '4532 8910 2214 4242',
    name: user?.name || 'QuickKart Shopper',
    expiry: '08/29',
    cvv: '742',
  });
  const [selectedWallet, setSelectedWallet] = useState('QuickKart Credits (₹2,500)');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');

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

  const validateSimulatedPayment = () => {
    if (payMethod === 'UPI' && !upiId.includes('@')) {
      toast.error('Please enter a valid simulated UPI ID (e.g. name@okaxis)');
      return false;
    }
    if (payMethod === 'CARD') {
      const digits = cardForm.number.replace(/\s+/g, '');
      if (digits.length < 12 || !cardForm.expiry.includes('/') || cardForm.cvv.length < 3) {
        toast.error('Please complete the simulated card details');
        return false;
      }
    }
    return true;
  };

  const placeOrder = async () => {
    if (!selectedAddress?.id) {
      toast.error('Please select a saved delivery address');
      setStep(1);
      return;
    }
    if (!validateSimulatedPayment()) {
      setStep(2);
      return;
    }

    setPlacing(true);
    setCheckoutError(null);
    if (payMethod !== 'COD') {
      setSimProcessing(true);
      await new Promise((r) => setTimeout(r, 1050));
      setSimProcessing(false);
    }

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

      setOrderPlaced(true);
      clearCart();
      toast.success(payMethod === 'COD' ? 'Order placed successfully!' : `Simulated ${payMethod} payment authorized!`);
      navigate(`/order-confirmed/${order.id}`);
    } catch (err) {
      const msg = err.message || 'Failed to place order';
      setCheckoutError({
        code: err.error?.code || 'ORDER_ERROR',
        message: msg,
      });
      toast.error(msg);
    } finally {
      setSimProcessing(false);
      setPlacing(false);
    }
  };

  const formatAddressText = (addr) => {
    if (!addr) return '';
    return [addr.line1 || addr.house, addr.line2 || addr.street, addr.city, addr.state, addr.pincode]
      .filter(Boolean)
      .join(', ');
  };

  const getPaymentSummaryText = () => {
    switch (payMethod) {
      case 'UPI':         return `UPI (${upiApp} · ${upiId}) — Simulated Instant Auth`;
      case 'CARD':        return `Card ending •••• ${cardForm.number.replace(/\s+/g, '').slice(-4)} — Simulated`;
      case 'WALLET':      return `${selectedWallet} — Simulated`;
      case 'NET_BANKING': return `Net Banking (${selectedBank}) — Simulated`;
      default:            return `Cash on Delivery — Payable on delivery (₹${total})`;
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      {/* Simulated Online Payment Overlay */}
      {simProcessing && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0D0D0D] text-white rounded-[32px] p-8 max-w-sm w-full text-center border border-white/15 shadow-2xl animate-fade-in">
            <div className="w-16 h-16 rounded-full border-4 border-[#C7F249] border-t-transparent animate-spin mx-auto mb-5" />
            <p className="font-mono-num text-[10px] tracking-widest uppercase text-[#C7F249] font-bold mb-1">
              SIMULATED GATEWAY
            </p>
            <h3 className="font-display text-xl font-bold mb-1">Authorizing {payMethod} Payment</h3>
            <p className="text-xs text-white/60">Verifying sandbox authorization for ₹{total} — no real charge.</p>
          </div>
        </div>
      )}

      <div className="mb-6">
        <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-dark-400 mb-1">EXPRESS CHECKOUT</p>
        <h1 className="font-display text-3xl font-bold text-dark-900">
          Complete your <span className="font-serif-italic font-normal text-4xl text-dark-700">Order</span>
        </h1>
      </div>

      {/* Stepper */}
      <div className="flex items-center justify-center gap-2 mb-8">
        {STEPS.map((s, i) => (
          <div key={s.id} className="flex items-center">
            <button
              type="button"
              onClick={() => s.id < step && setStep(s.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-full border transition-all ${
                step === s.id
                  ? 'bg-[#0D0D0D] text-white border-[#0D0D0D]'
                  : step > s.id
                    ? 'bg-green-50 text-green-700 border-green-200'
                    : 'bg-white text-dark-400 border-black/[0.08]'
              }`}
            >
              <span className="font-mono-num text-xs font-bold">
                {step > s.id ? '✓' : `0${s.id}`}
              </span>
              <span className="font-display font-bold text-xs hidden sm:inline">{s.label}</span>
            </button>
            {i < STEPS.length - 1 && (
              <div className={`w-6 sm:w-10 h-0.5 mx-1 ${step > s.id ? 'bg-green-500' : 'bg-black/[0.08]'}`} />
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Step Content (7 cols) */}
        <div className="lg:col-span-7">
          {/* Step 1 — Address */}
          {step === 1 && (
            <div className="bg-white rounded-[28px] border border-black/[0.07] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 animate-fade-in">
              <h2 className="font-display font-bold text-dark-900 text-lg mb-5 flex items-center gap-2">
                <MapPin size={19} className="text-brand-600" /> Delivery Address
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
                        className={`w-full flex items-start gap-4 p-4 rounded-2xl border-2 text-left transition-all ${
                          isSelected ? 'border-[#0D0D0D] bg-neutral-50' : 'border-black/[0.07] hover:border-black/20'
                        }`}
                      >
                        <div className={`p-2.5 rounded-xl flex-shrink-0 ${isSelected ? 'bg-[#0D0D0D] text-[#C7F249]' : 'bg-neutral-100 text-dark-500'}`}>
                          <Icon size={16} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="font-display font-bold text-sm text-dark-900">{addr.label}</span>
                            {addr.isDefault && (
                              <span className="font-mono-num text-[10px] font-bold bg-[#C7F249] text-dark-900 px-2 py-0.5 rounded-full">DEFAULT</span>
                            )}
                          </div>
                          <p className="text-xs text-dark-500 mt-0.5">{formatAddressText(addr)}</p>
                        </div>
                        {isSelected && <CheckCircle size={18} className="text-dark-900 flex-shrink-0" />}
                      </button>
                    );
                  })}

                  {addresses.length === 0 && !showAddAddress && (
                    <p className="text-sm text-dark-500 bg-neutral-50 rounded-2xl p-4">
                      You do not have any saved addresses yet. Add one below to continue.
                    </p>
                  )}

                  {!showAddAddress ? (
                    <button
                      type="button"
                      onClick={() => setShowAddAddress(true)}
                      className="w-full flex items-center justify-center gap-2 p-4 rounded-2xl border-2 border-dashed border-black/15 hover:border-[#0D0D0D] text-dark-600 hover:text-dark-900 transition-all text-sm font-bold"
                    >
                      <Plus size={16} /> Add New Address
                    </button>
                  ) : (
                    <form onSubmit={handleSaveNewAddress} className="p-4 rounded-2xl border border-black/10 bg-neutral-50 space-y-3">
                      <p className="font-display text-sm font-bold text-dark-900">New Delivery Address</p>
                      <div className="flex gap-2">
                        {['Home', 'Work', 'Other'].map((lbl) => (
                          <button
                            key={lbl}
                            type="button"
                            onClick={() => setAddrForm({ ...addrForm, label: lbl })}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                              addrForm.label === lbl
                                ? 'bg-[#0D0D0D] text-white border-[#0D0D0D]'
                                : 'bg-white text-dark-600 border-black/10'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                      <input type="text" value={addrForm.line1} onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })} placeholder="House / Flat No., Street, Area *" className="input text-sm" required />
                      <input type="text" value={addrForm.line2} onChange={(e) => setAddrForm({ ...addrForm, line2: e.target.value })} placeholder="Landmark (Optional)" className="input text-sm" />
                      <div className="grid grid-cols-3 gap-2">
                        <input type="text" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} placeholder="City *" className="input text-sm" required />
                        <input type="text" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} placeholder="State *" className="input text-sm" required />
                        <input type="text" value={addrForm.pincode} onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })} placeholder="Pincode *" className="input text-sm" required />
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setShowAddAddress(false)} className="btn-secondary flex-1 py-2 text-xs">Cancel</button>
                        <button type="submit" disabled={savingAddr} className="btn-primary flex-1 py-2 text-xs">{savingAddr ? 'Saving...' : 'Save Address'}</button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setStep(2)}
                disabled={!selectedAddress?.id}
                className="btn-primary w-full py-3.5 text-base disabled:opacity-45"
              >
                Continue to Payment <ChevronRight size={16} className="inline" />
              </button>
            </div>
          )}

          {/* Step 2 — Full Simulated Payment Suite */}
          {step === 2 && (
            <div className="bg-white rounded-[28px] border border-black/[0.07] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 animate-fade-in">
              <div className="flex items-center justify-between gap-2 mb-5">
                <h2 className="font-display font-bold text-dark-900 text-lg flex items-center gap-2">
                  <CreditCard size={19} className="text-brand-600" /> Payment Method
                </h2>
                <span className="font-mono-num text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  SANDBOX PAYMENT MODE
                </span>
              </div>

              <div className="space-y-3 mb-6">
                {PAYMENT_METHODS.map((pm) => {
                  const Icon = pm.icon;
                  const active = payMethod === pm.id;
                  return (
                    <div
                      key={pm.id}
                      className={`rounded-2xl border-2 transition-all overflow-hidden ${
                        active ? 'border-[#0D0D0D] bg-neutral-50/70' : 'border-black/[0.07] hover:border-black/20 bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setPayMethod(pm.id)}
                        className="w-full flex items-center gap-3.5 p-4 text-left"
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                          active ? 'bg-[#0D0D0D] text-[#C7F249]' : 'bg-neutral-100 text-dark-600'
                        }`}>
                          <Icon size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-display font-bold text-sm text-dark-900">{pm.label}</p>
                            <span className="font-mono-num text-[9px] font-bold px-2 py-0.5 rounded-full bg-black/[0.06] text-dark-700">
                              {pm.badge}
                            </span>
                          </div>
                          <p className="text-xs text-dark-500 mt-0.5">{pm.sub}</p>
                        </div>
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                          active ? 'border-[#0D0D0D] bg-[#0D0D0D]' : 'border-dark-300'
                        }`}>
                          {active && <div className="w-2 h-2 rounded-full bg-[#C7F249]" />}
                        </div>
                      </button>

                      {/* Expanded Simulated Details per Method */}
                      {active && pm.id === 'UPI' && (
                        <div className="px-4 pb-4 pt-1 border-t border-black/[0.05] space-y-3">
                          <div className="flex flex-wrap gap-2 pt-2">
                            {UPI_APPS.map((app) => (
                              <button
                                key={app}
                                type="button"
                                onClick={() => setUpiApp(app)}
                                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                                  upiApp === app
                                    ? 'bg-[#0D0D0D] text-[#C7F249] border-[#0D0D0D]'
                                    : 'bg-white text-dark-700 border-black/10 hover:border-black/30'
                                }`}
                              >
                                {app}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            value={upiId}
                            onChange={(e) => setUpiId(e.target.value)}
                            placeholder="Enter UPI ID (e.g. yourname@okaxis)"
                            className="input text-xs font-mono-num"
                          />
                        </div>
                      )}

                      {active && pm.id === 'CARD' && (
                        <div className="px-4 pb-4 pt-2 border-t border-black/[0.05] space-y-3">
                          {/* Live Virtual Card Preview */}
                          <div className="rounded-2xl bg-gradient-to-br from-[#0D0D0D] via-neutral-800 to-neutral-900 text-white p-4 relative overflow-hidden">
                            <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-[#C7F249]/20 blur-2xl" />
                            <div className="flex items-center justify-between text-[10px] font-mono-num text-white/60 mb-4">
                              <span>VIRTUAL TEST CARD</span>
                              <span className="text-[#C7F249] font-bold">VISA</span>
                            </div>
                            <p className="font-mono-num text-base sm:text-lg tracking-widest font-bold mb-4">
                              {cardForm.number || '•••• •••• •••• ••••'}
                            </p>
                            <div className="flex justify-between text-[11px] font-mono-num text-white/80">
                              <span className="uppercase truncate max-w-[160px]">{cardForm.name || 'CARDHOLDER'}</span>
                              <span>EXP {cardForm.expiry || 'MM/YY'}</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              value={cardForm.number}
                              onChange={(e) => setCardForm({ ...cardForm, number: e.target.value })}
                              placeholder="Card Number"
                              className="input text-xs font-mono-num sm:col-span-2"
                            />
                            <input
                              type="text"
                              value={cardForm.name}
                              onChange={(e) => setCardForm({ ...cardForm, name: e.target.value })}
                              placeholder="Cardholder Name"
                              className="input text-xs sm:col-span-2"
                            />
                            <input
                              type="text"
                              value={cardForm.expiry}
                              onChange={(e) => setCardForm({ ...cardForm, expiry: e.target.value })}
                              placeholder="MM/YY"
                              className="input text-xs font-mono-num"
                            />
                            <input
                              type="password"
                              maxLength={4}
                              value={cardForm.cvv}
                              onChange={(e) => setCardForm({ ...cardForm, cvv: e.target.value })}
                              placeholder="CVV"
                              className="input text-xs font-mono-num"
                            />
                          </div>
                        </div>
                      )}

                      {active && pm.id === 'WALLET' && (
                        <div className="px-4 pb-4 pt-2 border-t border-black/[0.05] flex flex-wrap gap-2">
                          {['QuickKart Credits (₹2,500)', 'Amazon Pay Wallet', 'Paytm Wallet'].map((w) => (
                            <button
                              key={w}
                              type="button"
                              onClick={() => setSelectedWallet(w)}
                              className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                                selectedWallet === w
                                  ? 'bg-[#0D0D0D] text-[#C7F249] border-[#0D0D0D]'
                                  : 'bg-white text-dark-700 border-black/10'
                              }`}
                            >
                              {w}
                            </button>
                          ))}
                        </div>
                      )}

                      {active && pm.id === 'NET_BANKING' && (
                        <div className="px-4 pb-4 pt-2 border-t border-black/[0.05] grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {BANKS.map((bank) => (
                            <button
                              key={bank}
                              type="button"
                              onClick={() => setSelectedBank(bank)}
                              className={`px-3 py-2 rounded-xl text-xs font-bold border text-left ${
                                selectedBank === bank
                                  ? 'bg-[#0D0D0D] text-[#C7F249] border-[#0D0D0D]'
                                  : 'bg-white text-dark-700 border-black/10'
                              }`}
                            >
                              {bank}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-3">
                <button type="button" onClick={() => setStep(1)} className="btn-secondary flex-1 py-3">Back</button>
                <button
                  type="button"
                  onClick={() => {
                    if (validateSimulatedPayment()) setStep(3);
                  }}
                  className="btn-primary flex-1 py-3"
                >
                  Review Order <ChevronRight size={16} className="inline" />
                </button>
              </div>
            </div>
          )}

          {/* Step 3 — Review */}
          {step === 3 && (
            <div className="bg-white rounded-[28px] border border-black/[0.07] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 space-y-5 animate-fade-in">
              <h2 className="font-display font-bold text-dark-900 text-lg flex items-center gap-2">
                <CheckCircle size={19} className="text-brand-600" /> Order Review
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
                      className="inline-flex items-center gap-1.5 text-xs font-bold bg-white border border-red-300 text-red-700 px-3 py-1.5 rounded-full hover:bg-red-100"
                    >
                      <RefreshCw size={12} className={syncingCart ? 'animate-spin' : ''} />
                      {syncingCart ? 'Updating...' : 'Refresh Latest Prices & Stock'}
                    </button>
                  )}
                </div>
              )}

              <div>
                <p className="font-mono-num text-xs font-bold uppercase tracking-wider text-dark-400 mb-3">
                  Items ({items.length})
                </p>
                <div className="space-y-2.5">
                  {items.map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                      <img src={item.image} alt="" className="w-10 h-10 rounded-xl object-contain bg-neutral-50 p-1 flex-shrink-0" />
                      <p className="text-sm font-medium text-dark-800 flex-1 truncate">{item.name}</p>
                      <span className="font-mono-num text-xs font-bold text-dark-500">×{item.quantity}</span>
                      <span className="font-mono-num text-sm font-bold text-dark-900 w-16 text-right">₹{item.price * item.quantity}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-black/[0.06]">
                <p className="font-mono-num text-xs font-bold uppercase tracking-wider text-dark-400 mb-1">Delivery To</p>
                <p className="text-sm text-dark-600">
                  <span className="font-bold text-dark-900">{selectedAddress?.label}:</span> {formatAddressText(selectedAddress)}
                </p>
              </div>

              <div className="pt-4 border-t border-black/[0.06]">
                <p className="font-mono-num text-xs font-bold uppercase tracking-wider text-dark-400 mb-1">Payment</p>
                <p className="text-sm text-dark-900 font-semibold flex items-center gap-1.5">
                  <Sparkles size={14} className="text-amber-500" /> {getPaymentSummaryText()}
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setStep(2)} className="btn-secondary flex-1 py-3.5">Back</button>
                <button type="button" onClick={placeOrder} disabled={placing} className="btn-primary flex-1 py-3.5 text-base">
                  {placing ? (
                    <span className="flex items-center gap-2 justify-center">
                      <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      Processing...
                    </span>
                  ) : payMethod === 'COD' ? `Place COD Order · ₹${total}` : `Pay ₹${total} (${payMethod})`}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Order Summary Sidebar (5 cols) */}
        <div className="lg:col-span-5">
          <div className="bg-[#0D0D0D] text-white rounded-[28px] p-6 h-fit sticky top-24 relative overflow-hidden">
            <div aria-hidden="true" className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-[#C7F249]/15 blur-3xl pointer-events-none" />
            <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-[#C7F249] mb-1">SUMMARY</p>
            <h3 className="font-display text-lg font-bold mb-4">Order Breakdown</h3>
            <div className="space-y-2 text-sm mb-4">
              {items.slice(0, 4).map((i) => (
                <div key={i.id} className="flex justify-between text-white/75">
                  <span className="truncate mr-2">{i.name} ×{i.quantity}</span>
                  <span className="font-mono-num flex-shrink-0 text-white">₹{i.price * i.quantity}</span>
                </div>
              ))}
              {items.length > 4 && <p className="text-xs text-white/50">+{items.length - 4} more items</p>}
            </div>
            <div className="space-y-2 pt-3 border-t border-white/15 text-sm">
              <div className="flex justify-between text-white/70"><span>Subtotal</span><span className="font-mono-num text-white">₹{subtotal}</span></div>
              <div className="flex justify-between text-white/70">
                <span>Delivery</span>
                <span className={`font-mono-num font-bold ${deliveryFee === 0 ? 'text-[#C7F249]' : 'text-white'}`}>
                  {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                </span>
              </div>
              {couponDiscount > 0 && <div className="flex justify-between text-[#C7F249]"><span>Coupon</span><span className="font-mono-num">-₹{couponDiscount}</span></div>}
              <div className="flex justify-between font-display font-bold text-base pt-3 border-t border-white/15">
                <span>{payMethod === 'COD' ? 'Payable on delivery' : `Pay via ${payMethod}`}</span>
                <span className="font-mono-num text-xl text-[#C7F249]">₹{total}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-4 bg-white/[0.08] border border-white/10 rounded-2xl px-3.5 py-2.5">
              <ShieldCheck size={14} className="text-[#C7F249]" />
              <span className="text-xs text-white/80 font-medium">12–20 min express drop · Encrypted Test Checkout</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
