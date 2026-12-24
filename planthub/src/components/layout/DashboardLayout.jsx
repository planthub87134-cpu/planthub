// PlantHub — Dashboard Layout (Sidebar + Content)

import React, { useState } from 'react';
import { Link, Outlet, useNavigate, useLocation } from 'react-router';
import { useAuth } from '../../context/AuthContext';

export default function DashboardLayout({ role = 'admin' }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [activeView, setActiveView] = useState(() => {
    const path = location.pathname;
    if (path.includes('inventory')) return 'inventory';
    if (path.includes('orders')) return 'orders';
    if (path.includes('users')) return 'users';
    if (path.includes('tickets')) return 'tickets';
    if (role === 'agent') return 'tickets';
    return 'overview';
  });

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const adminLinks = [
    { id: 'overview', label: '📊 Analytics', icon: '📊' },
    { id: 'funnel', label: '🎯 Funnel & Heatmap', icon: '🎯' },
    { id: 'inventory', label: '🌿 Products', icon: '🌿' },
    { id: 'orders', label: '📦 Orders', icon: '📦' },
    { id: 'users', label: '👥 Users', icon: '👥' },
    { id: 'crm', label: '🏥 CRM & Doctor', icon: '🏥' },
  ];

  const managerLinks = [
    { id: 'overview', label: '📊 Executive Overview', icon: '📊' },
    { id: 'operations', label: '⚙️ Operations & KPI', icon: '⚙️' },
    { id: 'financials', label: '💰 Financials', icon: '💰' },
    { id: 'inventory', label: '📦 Inventory & Quality', icon: '📦' },
    { id: 'insights', label: '📈 Product Insights', icon: '📈' },
  ];

  const agentLinks = [
    { id: 'tickets', label: '🎧 Support Tickets', icon: '🎧' },
    { id: 'crm', label: '🏥 CRM & Doctor', icon: '🏥' },
  ];

  const links = role === 'admin' ? adminLinks : role === 'manager' ? managerLinks : agentLinks;

  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar">
        <Link to="/" className={`dashboard-sidebar-brand ${role}`}>
          {role === 'admin' ? '⚙️ Admin' : role === 'manager' ? '📦 Manager' : '🎧 Agent'}
        </Link>

        <nav className="dashboard-sidebar-nav">
          {links.map(link => (
            <button
              key={link.id}
              className={`dashboard-sidebar-link ${activeView === link.id ? `active ${role}` : ''}`}
              onClick={() => setActiveView(link.id)}
              id={`sidebar-${link.id}`}
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 'var(--space-4)', marginTop: 'auto' }}>
          <div style={{ padding: 'var(--space-3)', marginBottom: 'var(--space-3)' }}>
            <div style={{ fontWeight: 'var(--font-bold)', fontSize: 'var(--text-sm)' }}>{user?.name}</div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{user?.email}</div>
          </div>
          <button
            className="dashboard-sidebar-link"
            onClick={() => navigate('/')}
            style={{ color: 'var(--text-secondary)' }}
          >
            🏠 Back to Site
          </button>
          <button
            className="dashboard-sidebar-link"
            onClick={handleLogout}
            style={{ color: 'var(--danger-500)' }}
            id="dashboard-logout"
          >
            🚪 Sign Out
          </button>
        </div>
      </aside>

      <div className="dashboard-content">
        <Outlet context={{ activeView, setActiveView }} />
      </div>
    </div>
  );
}
