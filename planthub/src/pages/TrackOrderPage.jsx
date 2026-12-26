import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router';
import {
  Package,
  Truck,
  CheckCircle2,
  MapPin,
  Search,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useCart } from '../hooks/useCart';
import { formatCurrency } from '../utils/formatters';

function buildTimeline(order) {
  const status = String(order.status || 'pending').toLowerCase();
  const stageIndex =
    status === 'delivered'
      ? 4
      : status === 'out_for_delivery' || status === 'out for delivery'
        ? 3
        : status === 'shipped'
          ? 2
          : status === 'packed' || status === 'processing'
            ? 1
            : 0;

  return [
    {
      id: 1,
      title: 'Order Placed',
      date: order.date || 'Confirmed',
      description: 'Your order was received and confirmed.',
      completed: stageIndex >= 0,
      icon: <CheckCircle2 size={22} />,
    },
    {
      id: 2,
      title: 'Packed & Ready',
      date: stageIndex >= 1 ? 'Completed' : 'Pending',
      description: 'Plants are safely packed in moisture-locked, damage-proof boxes.',
      completed: stageIndex >= 1,
      icon: <Package size={22} />,
    },
    {
      id: 3,
      title: 'Shipped (In Transit)',
      date: stageIndex >= 2 ? 'In Transit' : 'Pending',
      description: 'Your package has been handed to our courier partner.',
      completed: stageIndex >= 2,
      icon: <Truck size={22} />,
    },
    {
      id: 4,
      title: 'Out for Delivery',
      date: stageIndex >= 3 ? 'On the way' : 'Pending',
      description: 'Delivery executive will contact you before reaching.',
      completed: stageIndex >= 3,
      icon: <MapPin size={22} />,
    },
    {
      id: 5,
      title: 'Delivered',
      date: stageIndex >= 4 ? 'Delivered' : 'Pending',
      description: 'Order delivered safely to your doorstep.',
      completed: stageIndex >= 4,
      icon: <CheckCircle2 size={22} />,
    },
  ];
}

export default function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const { orders } = useCart();

  const initialQuery = searchParams.get('id') || '';
  const [orderId, setOrderId] = useState(initialQuery);
  const [isSearching, setIsSearching] = useState(false);
  const [trackingData, setTrackingData] = useState(null);
  const [notFound, setNotFound] = useState(false);

  const performLookup = async (rawQuery) => {
    const query = String(rawQuery || '').trim();
    if (!query) return;

    setIsSearching(true);
    setTrackingData(null);
    setNotFound(false);

    const lower = query.toLowerCase();

    // 1. Check in-memory / loaded orders first
    let found = orders.find(
      (o) =>
        String(o.id || '').toLowerCase() === lower ||
        String(o.trackingnumber || o.trackingNumber || '').toLowerCase() === lower
    );

    // 2. Query Supabase directly for live order lookup
    if (!found && supabase) {
      try {
        const upper = query.toUpperCase();
        const { data } = await supabase
          .from('orders')
          .select('*, items:order_items(*)')
          .or(`id.eq.${upper},trackingnumber.eq.${upper}`)
          .limit(1);

        if (Array.isArray(data) && data.length > 0) {
          found = data[0];
        }
      } catch (err) {
        console.error('Order tracking lookup error:', err);
      }
    }

    setIsSearching(false);

    if (!found) {
      setNotFound(true);
      return;
    }

    const normalizedStatus = String(found.status || 'pending').toLowerCase();
    const displayStatus =
      normalizedStatus.charAt(0).toUpperCase() + normalizedStatus.slice(1);

    setTrackingData({
      id: found.id,
      trackingNumber: found.trackingnumber || found.trackingNumber || 'Pending Assignment',
      status: displayStatus,
      date: found.date || '',
      total: found.total || 0,
      items: Array.isArray(found.items) ? found.items : [],
      carrier: found.courier || 'Greenera Logistics',
      events: buildTimeline(found),
    });
  };

  useEffect(() => {
    if (initialQuery) {
      performLookup(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleTrack = (e) => {
    e.preventDefault();
    performLookup(orderId);
  };

  return (
    <div
      className="page-enter"
      style={{ minHeight: '80vh', padding: 'var(--space-12) 0', background: 'var(--bg-secondary)' }}
    >
      <div className="container" style={{ maxWidth: '800px' }}>
        {/* Header & Search Form */}
        <div
          className="card"
          style={{ padding: 'var(--space-8)', textAlign: 'center', marginBottom: 'var(--space-8)' }}
        >
          <div
            style={{
              display: 'inline-flex',
              padding: '16px',
              background: 'var(--primary-50)',
              color: 'var(--primary-600)',
              borderRadius: '50%',
              marginBottom: 'var(--space-4)',
            }}
          >
            <MapPin size={40} />
          </div>
          <h1 style={{ fontSize: '2.25rem', marginBottom: 'var(--space-2)' }}>Track Your Order</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 'var(--space-6)' }}>
            Enter your Order ID (e.g. <strong>ORD001</strong>) or Tracking Number (e.g.{' '}
            <strong>TRK-PH-002</strong>) for live status.
          </p>

          <form
            onSubmit={handleTrack}
            style={{ maxWidth: '520px', margin: '0 auto', position: 'relative' }}
          >
            <div className="input-group" style={{ position: 'relative' }}>
              <Search
                size={20}
                style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="text"
                className="input"
                placeholder="e.g. ORD001 or TRK-PH-002"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                style={{ width: '100%', paddingLeft: '44px', paddingRight: '110px', height: '54px' }}
                required
              />
              <button
                type="submit"
                className="btn btn-primary"
                style={{ position: 'absolute', right: '4px', top: '4px', bottom: '4px', padding: '0 22px' }}
                disabled={isSearching}
              >
                {isSearching ? 'Checking...' : 'Track'}
              </button>
            </div>
          </form>
        </div>

        {/* Not Found */}
        {notFound && (
          <div
            className="card"
            style={{ padding: 'var(--space-8)', textAlign: 'center' }}
          >
            <AlertCircle size={40} style={{ color: 'var(--danger-500)', margin: '0 auto 12px' }} />
            <h3 style={{ marginBottom: '8px' }}>Order not found</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>
              No order matched <strong>{orderId.toUpperCase()}</strong>. Please check your Order ID
              or tracking number and try again.
            </p>
            <Link to="/orders" className="btn btn-outline">
              View My Orders
            </Link>
          </div>
        )}

        {/* Tracking Results */}
        {trackingData && (
          <div className="card animate-slide-up" style={{ padding: 'var(--space-8)' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 'var(--space-4)',
                borderBottom: '1px solid var(--border-light)',
                paddingBottom: 'var(--space-6)',
                marginBottom: 'var(--space-8)',
              }}
            >
              <div>
                <h2 style={{ fontSize: '1.5rem', marginBottom: '6px' }}>Order #{trackingData.id}</h2>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '16px',
                    color: 'var(--text-secondary)',
                    fontSize: '0.9rem',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Truck size={14} /> {trackingData.carrier}
                  </span>
                  <span>AWB: <strong>{trackingData.trackingNumber}</strong></span>
                  {trackingData.date && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Calendar size={14} /> {trackingData.date}
                    </span>
                  )}
                </div>
              </div>
              <div
                style={{
                  textAlign: 'right',
                  background: 'var(--primary-50)',
                  padding: '12px 20px',
                  borderRadius: 'var(--radius-lg)',
                }}
              >
                <div
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--primary-700)',
                    fontWeight: 'bold',
                    textTransform: 'uppercase',
                  }}
                >
                  Current Status
                </div>
                <div style={{ fontSize: '1.15rem', fontWeight: 'bold', color: 'var(--primary-900)' }}>
                  {trackingData.status}
                </div>
                {trackingData.total > 0 && (
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Total: {formatCurrency(trackingData.total)}
                  </div>
                )}
              </div>
            </div>

            {/* Vertical Timeline */}
            <div style={{ paddingLeft: '8px' }}>
              {trackingData.events.map((event, index) => {
                const isLast = index === trackingData.events.length - 1;
                return (
                  <div
                    key={event.id}
                    style={{
                      display: 'flex',
                      position: 'relative',
                      marginBottom: isLast ? '0' : 'var(--space-8)',
                    }}
                  >
                    {!isLast && (
                      <div
                        style={{
                          position: 'absolute',
                          left: '19px',
                          top: '40px',
                          bottom: '-32px',
                          width: '2px',
                          backgroundColor: event.completed ? 'var(--primary-500)' : 'var(--border-light)',
                        }}
                      />
                    )}

                    <div
                      style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        backgroundColor: event.completed ? 'var(--primary-500)' : 'var(--bg-primary)',
                        border: event.completed ? 'none' : '2px solid var(--border-light)',
                        color: event.completed ? 'white' : 'var(--text-muted)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        zIndex: 1,
                      }}
                    >
                      {event.icon}
                    </div>

                    <div style={{ marginLeft: 'var(--space-5)', flex: 1 }}>
                      <h3
                        style={{
                          fontSize: '1.1rem',
                          color: event.completed ? 'var(--text-primary)' : 'var(--text-muted)',
                          marginBottom: '2px',
                        }}
                      >
                        {event.title}
                      </h3>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                        {event.date}
                      </p>
                      <p style={{ color: event.completed ? 'var(--text-secondary)' : 'var(--text-muted)', margin: 0 }}>
                        {event.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {trackingData.items.length > 0 && (
              <div style={{ marginTop: 'var(--space-8)', paddingTop: 'var(--space-6)', borderTop: '1px solid var(--border-light)' }}>
                <h4 style={{ marginBottom: '12px' }}>Items in this order</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {trackingData.items.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.9rem',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span>
                        {item.name} × {item.qty}
                      </span>
                      <strong>{formatCurrency(item.price * item.qty)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
