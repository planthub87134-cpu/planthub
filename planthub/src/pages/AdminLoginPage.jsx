import React, { useState } from 'react';
import { Navigate, Link, useNavigate } from 'react-router';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AdminLoginPage() {
  const { user, isAdmin, loading, login, signOut } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (loading) {
    return (
      <div className="spinner-page">
        <div className="spinner spinner-lg"></div>
      </div>
    );
  }

  if (user && isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError('Please enter your admin email and password.');
      return;
    }

    setIsSubmitting(true);
    const { user: loggedInUser, error: loginError } = await login(cleanEmail, password);

    if (loginError) {
      setIsSubmitting(false);
      setError(loginError.message);
      return;
    }

    if (!loggedInUser?.isAdmin) {
      await signOut();
      setIsSubmitting(false);
      setError('This account does not have admin access.');
      return;
    }

    setIsSubmitting(false);
    navigate('/admin', { replace: true });
  };

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ maxWidth: '440px' }}>
        <div className="auth-topbar" style={{ marginBottom: 'var(--space-4)' }}>
          <Link to="/" className="auth-back-link">
            <ArrowLeft size={16} /> Back to Store
          </Link>
        </div>

        <div className="auth-header">
          <div
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '16px',
              background: 'var(--primary-100)',
              color: 'var(--primary-700)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto var(--space-4)',
            }}
          >
            <ShieldCheck size={30} />
          </div>
          <h1 className="auth-title" style={{ fontSize: 'var(--text-2xl)' }}>
            Admin Login
          </h1>
          <p className="auth-subtitle">Authorized administrators only</p>
        </div>

        {user && !isAdmin ? (
          <div className="auth-signedin-card">
            <p className="auth-subtitle" style={{ marginBottom: 'var(--space-5)' }}>
              You are currently signed in as <strong>{user.email}</strong>, which does not have
              admin access.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                type="button"
                className="auth-submit-btn"
                onClick={signOut}
              >
                <LogOut size={16} /> Sign Out &amp; Use Admin Account
              </button>
              <Link
                to="/"
                className="btn btn-outline"
                style={{ textAlign: 'center', padding: '12px', borderRadius: 'var(--radius-lg)' }}
              >
                Back to Home
              </Link>
            </div>
          </div>
        ) : (
          <>
            {error && (
              <div className="auth-alert auth-alert-error" role="alert">
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="auth-field">
                <label className="auth-label" htmlFor="admin-email">
                  Admin Email
                </label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon">
                    <Mail size={18} />
                  </span>
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    className="auth-input"
                    placeholder="Enter admin email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                    }}
                    required
                  />
                </div>
              </div>

              <div className="auth-field">
                <label className="auth-label" htmlFor="admin-password">
                  Password
                </label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon">
                    <Lock size={18} />
                  </span>
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="auth-input"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    required
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="auth-submit-btn" disabled={isSubmitting}>
                {isSubmitting ? (
                  'Verifying...'
                ) : (
                  <>
                    Sign In to Admin Panel <ArrowRight size={17} />
                  </>
                )}
              </button>
            </form>

            <div className="auth-footer">
              Customer account? <Link to="/login">Go to User Login</Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
