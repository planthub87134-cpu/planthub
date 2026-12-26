import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { Truck, CheckCircle, ShieldCheck, AlertCircle, ShoppingBag, Banknote, CreditCard } from 'lucide-react';
import { useCart } from '../hooks/useCart';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/formatters';
import { supabase } from '../lib/supabase';
import { trackBeginCheckout, trackAddPaymentInfo, trackPurchase } from '../services/analytics';

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

const CheckoutPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    cart,
    cartTotal,
    isGift,
    giftMessage,
    appliedCoupon,
    discountAmount,
    addOrder,
    clearCart,
  } = useCart();

  const [step, setStep] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState('cod'); // 'cod' | 'razorpay'
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: '',
    city: '',
    zip: '',
  });
  const trackedRef = useRef(false);
  const redirectTimerRef = useRef(null);

  const shipping = cartTotal > 999 ? 0 : 99;
  const giftWrapFee = isGift ? 99 : 0;
  const finalTotal = Math.max(0, cartTotal - discountAmount + shipping + giftWrapFee);

  useEffect(() => {
    if (cart.length > 0 && !trackedRef.current) {
      trackedRef.current = true;
      trackBeginCheckout(cart, finalTotal);
    }
  }, [cart, finalTotal]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (errorMsg) setErrorMsg('');
  };

  const handleNext = (e) => {
    e.preventDefault();
    setErrorMsg('');
    trackAddPaymentInfo(finalTotal, paymentMethod === 'cod' ? 'Cash on Delivery' : 'Razorpay');
    setStep(2);
  };

  const saveOrderToSupabase = async (paymentId, method = paymentMethod) => {
    const uniqueSuffix = `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
    const orderId = `ORD${uniqueSuffix}`;

    const baseOrder = {
      id: orderId,
      total: finalTotal,
      status: 'pending',
      date: new Date().toISOString().split('T')[0],
      trackingnumber: `TRK-PH-${uniqueSuffix}`,
    };

    const extendedOrder = {
      ...baseOrder,
      user_id: user?.id || null,
      customer_name: formData.name.trim(),
      customer_email: formData.email.trim(),
      customer_phone: formData.phone.trim(),
      shipping_address: `${formData.address.trim()}, ${formData.city.trim()} - ${formData.zip.trim()}`,
      payment_method: method,
      payment_id: paymentId,
      coupon_code: appliedCoupon?.code || null,
      discount_amount: discountAmount || 0,
      is_gift: Boolean(isGift),
      gift_message: isGift ? giftMessage : '',
    };

    if (supabase) {
      try {
        let { error: orderError } = await supabase.from('orders').insert(extendedOrder);
        // Graceful fallback if optional columns haven't been added via schema_and_rls.sql yet
        if (orderError && /column/i.test(orderError.message || '')) {
          ({ error: orderError } = await supabase.from('orders').insert(baseOrder));
        }

        if (orderError) {
          console.error('Error creating order:', orderError);
          setErrorMsg('Failed to save your order. Please try again or contact support.');
          setIsProcessing(false);
          return;
        }

        const orderItems = cart
          .filter((item) => typeof item.id === 'number' || /^\d+$/.test(String(item.id)))
          .map((item) => ({
            order_id: orderId,
            product_id: Number(item.id),
            qty: item.qty,
            price: item.price,
            name: item.name,
            image: item.image,
          }));

        if (orderItems.length > 0) {
          const { error: itemsError } = await supabase.from('order_items').insert(orderItems);
          if (itemsError) {
            console.error('Error saving order items:', itemsError);
            setErrorMsg('Order saved, but item details could not be recorded. Please contact support with Order ID ' + orderId + '.');
            setIsProcessing(false);
            return;
          }
        }
      } catch (err) {
        console.error('Supabase error:', err);
        setErrorMsg('Unable to complete order right now. Please try again.');
        setIsProcessing(false);
        return;
      }
    } else {
      await new Promise((resolve) => setTimeout(resolve, 600));
    }

    trackPurchase({ orderId, total: finalTotal, items: cart });

    addOrder({
      ...extendedOrder,
      trackingNumber: baseOrder.trackingnumber,
      items: cart,
      paymentId,
    });
    clearCart();
    setStep(3);
    setIsProcessing(false);
    redirectTimerRef.current = setTimeout(() => {
      navigate('/orders');
    }, 3000);
  };

  const handlePayment = async () => {
    setErrorMsg('');
    setIsProcessing(true);

    if (paymentMethod === 'cod') {
      await saveOrderToSupabase('COD', 'cod');
      return;
    }

    const res = await loadRazorpayScript();

    if (!res) {
      setErrorMsg('Razorpay SDK failed to load. Please check your internet connection.');
      setIsProcessing(false);
      return;
    }

    const rzpKey = import.meta.env.VITE_RAZORPAY_KEY || '';

    if (!rzpKey || rzpKey === 'rzp_test_dummy_key' || rzpKey.includes('dummy')) {
      setErrorMsg(
        'Online payment key is not configured yet. Please select Cash on Delivery (COD) to place your order now.'
      );
      setIsProcessing(false);
      return;
    }

    const options = {
      key: rzpKey,
      amount: Math.round(finalTotal * 100),
      currency: 'INR',
      name: 'Greenera Foundation',
      description: 'Plant Purchase',
      image: 'https://cdn-icons-png.flaticon.com/512/628/628283.png',
      handler: async function (response) {
        await saveOrderToSupabase(response.razorpay_payment_id, 'razorpay');
      },
      modal: {
        ondismiss: function () {
          setIsProcessing(false);
        },
      },
      prefill: {
        name: formData.name,
        email: formData.email,
        contact: formData.phone,
      },
      notes: {
        address: formData.address,
        giftMessage: isGift ? giftMessage : '',
      },
      theme: {
        color: '#16a34a',
      },
    };

    try {
      const paymentObject = new window.Razorpay(options);
      paymentObject.on('payment.failed', function (response) {
        console.error(response.error);
        setErrorMsg(`Payment failed: ${response.error.description}`);
        setIsProcessing(false);
      });
      paymentObject.open();
    } catch (err) {
      console.error(err);
      setErrorMsg('Unable to open payment gateway. Please try again or choose COD.');
      setIsProcessing(false);
    }
  };

  if (cart.length === 0 && step < 3) {
    return (
      <div className="checkout-page container page-enter" style={{ padding: 'var(--space-12) 0' }}>
        <div
          className="card"
          style={{
            maxWidth: '520px',
            margin: '0 auto',
            padding: 'var(--space-8)',
            textAlign: 'center',
          }}
        >
          <ShoppingBag size={48} style={{ margin: '0 auto 1rem', color: 'var(--primary-600)' }} />
          <h1 style={{ marginBottom: '0.5rem', fontSize: '1.8rem' }}>Your cart is empty</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
            Add some plants to your cart before proceeding to checkout.
          </p>
          <Link to="/shop" className="btn btn-primary">
            Browse Plants
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page container page-enter" style={{ padding: 'var(--space-8) 0' }}>
      {step < 3 && (
        <h1 style={{ textAlign: 'center', marginBottom: 'var(--space-8)' }}>
          Complete Your Order
        </h1>
      )}

      {errorMsg && (
        <div
          className="auth-alert auth-alert-error"
          style={{ maxWidth: '800px', margin: '0 auto var(--space-6)' }}
          role="alert"
        >
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {step === 3 ? (
        <div
          className="checkout-container card"
          style={{ maxWidth: '600px', margin: '0 auto', padding: 'var(--space-8)' }}
        >
          <div className="success-message text-center">
            <CheckCircle
              size={80}
              className="text-success mb-4 mx-auto"
              style={{ color: 'var(--primary-color)', margin: '0 auto 1rem' }}
            />
            <h2 style={{ marginBottom: 'var(--space-4)' }}>Order Placed Successfully!</h2>
            <p style={{ color: 'var(--text-secondary)' }}>
              Thank you for shopping with Greenera Foundation. Redirecting to your orders...
            </p>
          </div>
        </div>
      ) : (
        <div
          className="checkout-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 'var(--space-8)',
            alignItems: 'start',
          }}
        >
          {/* Left Column: Form */}
          <div className="checkout-form-section card" style={{ padding: 'var(--space-6)' }}>
            {step === 1 && (
              <form onSubmit={handleNext}>
                <h2
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    marginBottom: 'var(--space-6)',
                  }}
                >
                  <Truck className="icon" /> Shipping Details
                </h2>
                <div className="form-group" style={{ marginBottom: 'var(--space-4)' }}>
                  <input
                    name="name"
                    placeholder="Full Name"
                    required
                    className="input"
                    value={formData.name}
                    onChange={handleChange}
                  />
                </div>
                <div
                  className="form-row"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 'var(--space-4)',
                    marginBottom: 'var(--space-4)',
                  }}
                >
                  <input
                    name="email"
                    type="email"
                    placeholder="Email Address"
                    required
                    className="input"
                    value={formData.email}
                    onChange={handleChange}
                  />
                  <input
                    name="phone"
                    type="tel"
                    placeholder="Phone Number"
                    required
                    className="input"
                    value={formData.phone}
                    onChange={handleChange}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 'var(--space-4)' }}>
                  <input
                    name="address"
                    placeholder="Complete Address"
                    required
                    className="input"
                    value={formData.address}
                    onChange={handleChange}
                  />
                </div>
                <div
                  className="form-row"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 'var(--space-4)',
                    marginBottom: 'var(--space-6)',
                  }}
                >
                  <input
                    name="city"
                    placeholder="City"
                    required
                    className="input"
                    value={formData.city}
                    onChange={handleChange}
                  />
                  <input
                    name="zip"
                    placeholder="ZIP Code"
                    required
                    className="input"
                    value={formData.zip}
                    onChange={handleChange}
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-block" style={{ width: '100%' }}>
                  Continue to Payment
                </button>
              </form>
            )}

            {step === 2 && (
              <div>
                <h2
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    marginBottom: 'var(--space-6)',
                  }}
                >
                  <ShieldCheck className="icon" /> Choose Payment Method
                </h2>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: 'var(--space-6)' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '14px',
                      borderRadius: 'var(--radius-lg)',
                      border: paymentMethod === 'cod' ? '2px solid var(--primary-600)' : '1px solid var(--border-light)',
                      background: paymentMethod === 'cod' ? 'var(--primary-50)' : 'transparent',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cod"
                      checked={paymentMethod === 'cod'}
                      onChange={() => {
                        setPaymentMethod('cod');
                        setErrorMsg('');
                      }}
                    />
                    <Banknote size={22} style={{ color: 'var(--primary-700)' }} />
                    <div>
                      <div style={{ fontWeight: 700 }}>Cash on Delivery (COD)</div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        Pay when your plants arrive safely at your doorstep
                      </div>
                    </div>
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '14px',
                      borderRadius: 'var(--radius-lg)',
                      border: paymentMethod === 'razorpay' ? '2px solid var(--primary-600)' : '1px solid var(--border-light)',
                      background: paymentMethod === 'razorpay' ? 'var(--primary-50)' : 'transparent',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="razorpay"
                      checked={paymentMethod === 'razorpay'}
                      onChange={() => {
                        setPaymentMethod('razorpay');
                        setErrorMsg('');
                      }}
                    />
                    <CreditCard size={22} style={{ color: 'var(--primary-700)' }} />
                    <div>
                      <div style={{ fontWeight: 700 }}>UPI / Cards / Netbanking (Razorpay)</div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        Instant online payment via GPay, PhonePe, Paytm or cards
                      </div>
                    </div>
                  </label>
                </div>

                <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="btn btn-secondary"
                    style={{ flex: 1 }}
                    disabled={isProcessing}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handlePayment}
                    className="btn btn-primary"
                    style={{ flex: 2 }}
                    disabled={isProcessing}
                  >
                    {isProcessing
                      ? paymentMethod === 'cod'
                        ? 'Placing Order...'
                        : 'Opening Razorpay...'
                      : paymentMethod === 'cod'
                        ? `Place COD Order (${formatCurrency(finalTotal)})`
                        : `Pay ${formatCurrency(finalTotal)}`}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Order Summary */}
          <div
            className="order-summary-section card"
            style={{ padding: 'var(--space-6)', backgroundColor: 'var(--bg-secondary)' }}
          >
            <h3 style={{ marginBottom: 'var(--space-6)' }}>Order Summary</h3>
            <div
              className="summary-items"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-4)',
                marginBottom: 'var(--space-6)',
                maxHeight: '300px',
                overflowY: 'auto',
              }}
            >
              {cart.map((item) => (
                <div
                  key={item.cartKey || item.id}
                  style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    style={{ width: '60px', height: '60px', objectFit: 'cover', borderRadius: '8px' }}
                  />
                  <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: 'var(--font-bold)', margin: 0 }}>{item.name}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0 }}>
                      {item.selectedSize ? `${item.selectedSize} · ` : ''}Qty: {item.qty}
                    </p>
                  </div>
                  <p style={{ fontWeight: 'var(--font-bold)', margin: 0 }}>
                    {formatCurrency(item.price * item.qty)}
                  </p>
                </div>
              ))}
            </div>

            <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 'var(--space-4)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Subtotal</span>
                <span>{formatCurrency(cartTotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--space-2)', color: 'var(--success-600)', fontWeight: 600 }}>
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span>-{formatCurrency(discountAmount)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Shipping</span>
                <span>{shipping === 0 ? 'Free' : formatCurrency(shipping)}</span>
              </div>
              {isGift && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 'var(--space-4)',
                    color: 'var(--primary-600)',
                  }}
                >
                  <span>Gift Wrap</span>
                  <span>{formatCurrency(giftWrapFee)}</span>
                </div>
              )}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderTop: '1px solid var(--border-light)',
                  paddingTop: 'var(--space-4)',
                  fontSize: '1.2rem',
                  fontWeight: 'var(--font-bold)',
                }}
              >
                <span>Total</span>
                <span style={{ color: 'var(--primary-color)' }}>{formatCurrency(finalTotal)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CheckoutPage;
