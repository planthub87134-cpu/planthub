import React, { useEffect, useState } from 'react';
import { Trash2, ArrowRight, Gift, Tag, X } from 'lucide-react';
import { Link } from 'react-router';
import { useCart } from '../hooks/useCart';
import { formatCurrency } from '../utils/formatters';
import { trackViewCart } from '../services/analytics';

const CartPage = () => {
  const {
    cart: cartItems,
    removeFromCart,
    updateQuantity,
    cartTotal: subtotal,
    isGift,
    setIsGift,
    giftMessage,
    setGiftMessage,
    appliedCoupon,
    discountAmount,
    applyCoupon,
    removeCoupon,
  } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState(null);

  const shipping = subtotal > 999 ? 0 : 99;
  const giftWrapFee = isGift ? 99 : 0;
  const total = Math.max(0, subtotal - discountAmount + shipping + giftWrapFee);

  useEffect(() => {
    if (cartItems.length > 0) {
      trackViewCart(cartItems, subtotal);
    }
  }, [cartItems.length, subtotal]);

  const handleApplyCoupon = (codeOverride) => {
    const code = typeof codeOverride === 'string' ? codeOverride : couponInput;
    const res = applyCoupon(code);
    setCouponFeedback(res);
    if (res.ok) setCouponInput('');
  };

  return (
    <div className="cart-page container">
      <h1>Your Cart</h1>

      {cartItems.length === 0 ? (
        <div className="empty-cart">
          <p>Your cart is currently empty.</p>
          <Link to="/shop" className="btn btn-primary">
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items">
            {cartItems.map((item) => {
              const key = item.cartKey || item.id;
              return (
                <div key={key} className="cart-item card">
                  <img src={item.image} alt={item.name} />
                  <div className="item-details">
                    <h3>{item.name}</h3>
                    {item.selectedSize && (
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        Size: {item.selectedSize}
                      </p>
                    )}
                    <p className="price">{formatCurrency(item.price)}</p>
                  </div>
                  <div className="item-controls">
                    <div className="quantity-controls">
                      <button onClick={() => updateQuantity(key, item.qty - 1)}>-</button>
                      <span>{item.qty}</span>
                      <button onClick={() => updateQuantity(key, item.qty + 1)}>+</button>
                    </div>
                    <button
                      onClick={() => removeFromCart(key)}
                      className="btn-icon btn-danger"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="cart-summary card card-glass">
            <h3>Order Summary</h3>

            {/* Coupon / Promo Code */}
            <div
              style={{
                background: 'var(--bg-secondary)',
                padding: '12px',
                borderRadius: '10px',
                marginBottom: '16px',
                border: '1px solid var(--border-light)',
              }}
            >
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  marginBottom: '8px',
                }}
              >
                <Tag size={15} /> Have a Promo Code?
              </label>

              {appliedCoupon ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: 'var(--success-50)',
                    color: 'var(--success-700)',
                    border: '1px solid var(--success-200)',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                  }}
                >
                  <span>
                    {appliedCoupon.code} applied (-{formatCurrency(discountAmount)})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      removeCoupon();
                      setCouponFeedback(null);
                    }}
                    aria-label="Remove coupon"
                    style={{ color: 'inherit', display: 'flex' }}
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      className="input"
                      placeholder="WINTER30 / WELCOME15"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      style={{ flex: 1, padding: '8px 12px', fontSize: '0.85rem' }}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleApplyCoupon()}
                    >
                      Apply
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
                    {['WINTER30', 'WELCOME15', 'GREEN10'].map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => handleApplyCoupon(code)}
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '999px',
                          background: 'var(--primary-50)',
                          color: 'var(--primary-700)',
                          border: '1px solid var(--primary-200)',
                        }}
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {couponFeedback && !appliedCoupon && (
                <p
                  style={{
                    marginTop: '6px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: couponFeedback.ok ? 'var(--success-600)' : 'var(--danger-600)',
                  }}
                >
                  {couponFeedback.message}
                </p>
              )}
            </div>

            {/* Gift Wrap Option */}
            <div
              style={{
                background: 'var(--primary-50)',
                padding: '12px',
                borderRadius: '8px',
                marginBottom: '16px',
                border: '1px solid var(--primary-200)',
              }}
            >
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  color: 'var(--primary-700)',
                }}
              >
                <input
                  type="checkbox"
                  checked={isGift}
                  onChange={(e) => setIsGift(e.target.checked)}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--primary-600)' }}
                />
                <Gift size={18} /> Make this a Gift (Add ₹99)
              </label>
              {isGift && (
                <div style={{ marginTop: '12px', animation: 'fadeIn 0.3s ease' }}>
                  <textarea
                    className="input"
                    placeholder="Type your custom message for the greeting card..."
                    rows="3"
                    value={giftMessage}
                    onChange={(e) => setGiftMessage(e.target.value)}
                    style={{ width: '100%', resize: 'none', fontSize: '0.9rem' }}
                  />
                </div>
              )}
            </div>

            <div className="summary-row">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="summary-row" style={{ color: 'var(--success-600)', fontWeight: 600 }}>
                <span>Discount ({appliedCoupon?.code})</span>
                <span>-{formatCurrency(discountAmount)}</span>
              </div>
            )}
            <div className="summary-row">
              <span>Shipping</span>
              <span>{shipping === 0 ? 'Free' : formatCurrency(shipping)}</span>
            </div>
            {isGift && (
              <div className="summary-row" style={{ color: 'var(--primary-600)' }}>
                <span>Gift Wrap</span>
                <span>{formatCurrency(giftWrapFee)}</span>
              </div>
            )}
            <div className="summary-row total">
              <span>Total</span>
              <span>{formatCurrency(total)}</span>
            </div>
            <Link to="/checkout" className="btn btn-primary btn-block">
              Proceed to Checkout <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default CartPage;
