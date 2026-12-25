// PlantHub — Protected Route Component (Strict Admin-Only Enforcement)

import React from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, requiredRole, adminOnly = false }) {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="spinner-page">
        <div className="spinner spinner-lg"></div>
      </div>
    );
  }

  const requiresAdmin =
    adminOnly ||
    requiredRole === 'admin' ||
    requiredRole === 'manager' ||
    requiredRole === 'agent';

  // Logged-out users go to /login (except admin-only panels redirect quietly to home so they stay hidden)
  if (!user) {
    if (requiresAdmin) {
      return <Navigate to="/" replace />;
    }
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Admin, Manager, and Agent panels are strictly Admin-only
  if (requiresAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return children;
}
