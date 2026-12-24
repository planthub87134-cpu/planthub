import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShoppingBag,
  User,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';

const DEMO_ACCOUNTS = [
  { label: 'Customer', email: 'user@example.com', password: 'user123' },
  { label: 'Admin', email: 'admin@planthub.com', password: 'admin123' },
  { label: 'Manager', email: 'manager@planthub.com', password: 'manager123' },
  { label: 'Support Agent', email: 'agent@planthub.com', password: 'agent123' },
];

export default function LoginPage() {
  const { user, login, register, resetPassword, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from?.pathname
    ? `${location.state.from.pathname}${location.state.from.search || ''}`
    : null;

  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    agreed: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (error) setError('');
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setSuccessMsg('');
    setFormData((prev) => ({ ...prev, password: '', confirmPassword: '' }));
  };

  const redirectAfterLogin = (loggedInUser) => {
    if (loggedInUser.role === 'admin') {
      navigate('/admin', { replace: true });
    } else if (loggedInUser.role === 'manager') {
      navigate('/manager', { replace: true });
    } else if (loggedInUser.role === 'agent') {
      navigate('/agent', { replace: true });
    } else if (redirectTarget && redirectTarget !== '/login' && redirectTarget !== '/signup') {
      navigate(redirectTarget, { replace: true });
    } else {
      navigate('/profile', { replace: true });
    }
  };

  const handleDemoFill = (account) => {
    setMode('login');
    setError('');
    setSuccessMsg('');
    setFormData((prev) => ({
      ...prev,
      email: account.email,
      password: account.password,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanEmail = formData.email.trim().toLowerCase();

    if (mode === 'forgot') {
      if (!cleanEmail) {
        setError('Please enter your registered email address.');
        return;
      }
      setIsLoading(true);
      const { error: resetErr } = await resetPassword(cleanEmail);
      setIsLoading(false);
      if (resetErr) {
        setError(resetErr.message);
      } else {
        setSuccessMsg('Password reset link sent! Please check your email inbox.');
      }
      return;
    }

    if (mode === 'login') {
      if (!cleanEmail || !formData.password) {
        setError('Please enter both your email address and password.');
        return;
      }

      setIsLoading(true);
      const { user: loggedInUser, error: loginErr } = await login(cleanEmail, formData.password);
      setIsLoading(false);

      if (loginErr) {
        setError(loginErr.message);
      } else if (loggedInUser) {
        redirectAfterLogin(loggedInUser);
      }
      return;
    }

    // Create Account mode
    if (!formData.name.trim() || !cleanEmail || !formData.password || !formData.confirmPassword) {
      setError('Please fill in all required fields.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!formData.agreed) {
      setError('Please agree to the Privacy Policy and Terms & Conditions.');
      return;
    }

    setIsLoading(true);
    const { user: createdUser, error: regErr, needsEmailConfirmation } = await register({
      name: formData.name.trim(),
      email: cleanEmail,
      phone: formData.phone.trim(),
      password: formData.password,
    });
    setIsLoading(false);

    if (regErr) {
      setError(regErr.message);
      return;
    }

    if (needsEmailConfirmation) {
      setSuccessMsg(
        'Account created! Please check your email inbox and confirm your account before signing in.'
      );
      setMode('login');
      setFormData((prev) => ({ ...prev, password: '', confirmPassword: '' }));
      return;
    }

    if (createdUser) {
      redirectAfterLogin(createdUser);
    } else {
      navigate('/profile', { replace: true });
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-shell">
        {/* Left Botanical Brand Panel */}
        <aside className="auth-brand-panel">
          <div className="auth-brand-content">
            <Link to="/" className="auth-brand-link">
              <span className="auth-brand-badge">🌱</span>
              <span>Greenera Foundation</span>
            </Link>

            <p className="auth-brand-copy">
              Apne PlantHub account me sign in karein aur healthy indoor plants, smart care
              reminders, aur fast order tracking ka fayda uthayein.
            </p>

            <div className="auth-perks">
              <div className="auth-perk">
                <CheckCircle2 size={16} />
                <span>Track orders, wishlist &amp; cart across visits</span>
              </div>
              <div className="auth-perk">
                <CheckCircle2 size={16} />
                <span>Personalized watering &amp; feeding reminders</span>
              </div>
              <div className="auth-perk">
                <CheckCircle2 size={16} />
                <span>Access Plant Doctor &amp; 3D Pot Builder</span>
              </div>
            </div>
          </div>

          <div className="auth-quote">
            &ldquo;Best place for healthy indoor plants and super helpful care reminders!&rdquo;
            <div style={{ marginTop: '8px', fontWeight: 700, color: '#bbf7d0' }}>
              — Happy PlantHub Member
            </div>
          </div>
        </aside>

        {/* Right Form Panel */}
        <section className="auth-form-panel">
          <div className="auth-form-inner">
            <div className="auth-topbar">
              <Link to="/" className="auth-back-link">
                <ArrowLeft size={16} /> Back to Home
              </Link>
              <Link to="/" className="auth-mobile-brand">
                🌱 Greenera
              </Link>
            </div>

            {user ? (
              <div className="auth-signedin-card">
                <div className="auth-avatar">
                  {(user.name || user.email || 'U').charAt(0).toUpperCase()}
                </div>
                <h2 className="auth-title" style={{ fontSize: 'var(--text-2xl)' }}>
                  Welcome back, {(user.name || 'User').split(' ')[0]}!
                </h2>
                <p className="auth-subtitle" style={{ marginBottom: 'var(--space-6)' }}>
                  Signed in as <strong>{user.email}</strong> ({user.role || 'customer'})
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <button
                    type="button"
                    className="auth-submit-btn"
                    onClick={() => redirectAfterLogin(user)}
                  >
                    Go to My Account <ArrowRight size={17} />
                  </button>
                  <Link
                    to="/shop"
                    className="btn btn-outline"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      padding: '12px',
                      borderRadius: 'var(--radius-lg)',
                    }}
                  >
                    <ShoppingBag size={17} /> Browse Plants
                  </Link>
                  <button
                    type="button"
                    onClick={signOut}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '10px',
                      fontSize: 'var(--text-sm)',
                      fontWeight: 600,
                      color: 'var(--danger-600)',
                    }}
                  >
                    <LogOut size={16} /> Sign out &amp; switch account
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: 'var(--space-6)' }}>
                  <h1 className="auth-title">
                    {mode === 'forgot'
                      ? 'Reset Password'
                      : mode === 'login'
                        ? 'Sign In'
                        : 'Create Account'}
                  </h1>
                  <p className="auth-subtitle">
                    {mode === 'forgot'
                      ? 'Enter your email address to receive a password reset link.'
                      : mode === 'login'
                        ? 'Enter your email and password to access your account.'
                        : 'Join PlantHub to manage orders and plant care.'}
                  </p>
                </div>

                {mode !== 'forgot' && (
                  <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'login'}
                      className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
                      onClick={() => switchMode('login')}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'signup'}
                      className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
                      onClick={() => switchMode('signup')}
                    >
                      Create Account
                    </button>
                  </div>
                )}

                {error && (
                  <div className="auth-alert auth-alert-error" role="alert">
                    <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
                    <span>{error}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="auth-alert auth-alert-success" role="status">
                    <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
                    <span>{successMsg}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="auth-form">
                  {mode === 'signup' && (
                    <div className="auth-field">
                      <label className="auth-label" htmlFor="login-name">
                        Full Name
                      </label>
                      <div className="auth-input-wrap">
                        <span className="auth-input-icon">
                          <User size={18} />
                        </span>
                        <input
                          id="login-name"
                          type="text"
                          name="name"
                          autoComplete="name"
                          className="auth-input"
                          placeholder="Rahul Kumar"
                          value={formData.name}
                          onChange={handleChange}
                          required
                        />
                      </div>
                    </div>
                  )}

                  <div className="auth-field">
                    <label className="auth-label" htmlFor="login-email">
                      Email Address
                    </label>
                    <div className="auth-input-wrap">
                      <span className="auth-input-icon">
                        <Mail size={18} />
                      </span>
                      <input
                        id="login-email"
                        type="email"
                        name="email"
                        autoComplete="email"
                        className="auth-input"
                        placeholder="you@example.com"
                        value={formData.email}
                        onChange={handleChange}
                        required
                      />
                    </div>
                  </div>

                  {mode === 'signup' && (
                    <div className="auth-field">
                      <label className="auth-label" htmlFor="login-phone">
                        Mobile Number (Optional)
                      </label>
                      <div className="auth-input-wrap">
                        <span className="auth-input-icon">
                          <Phone size={18} />
                        </span>
                        <input
                          id="login-phone"
                          type="tel"
                          name="phone"
                          autoComplete="tel"
                          className="auth-input"
                          placeholder="+91 9876543210"
                          value={formData.phone}
                          onChange={handleChange}
                        />
                      </div>
                    </div>
                  )}

                  {mode !== 'forgot' && (
                    <div className="auth-field">
                      <div className="auth-label-row">
                        <label className="auth-label" htmlFor="login-password">
                          Password
                        </label>
                        {mode === 'login' && (
                          <button
                            type="button"
                            className="auth-link-btn"
                            onClick={() => switchMode('forgot')}
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="auth-input-wrap">
                        <span className="auth-input-icon">
                          <Lock size={18} />
                        </span>
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          name="password"
                          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                          className="auth-input"
                          placeholder="••••••••"
                          value={formData.password}
                          onChange={handleChange}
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
                  )}

                  {mode === 'signup' && (
                    <>
                      <div className="auth-field">
                        <label className="auth-label" htmlFor="login-confirm">
                          Confirm Password
                        </label>
                        <div className="auth-input-wrap">
                          <span className="auth-input-icon">
                            <Lock size={18} />
                          </span>
                          <input
                            id="login-confirm"
                            type={showConfirmPassword ? 'text' : 'password'}
                            name="confirmPassword"
                            autoComplete="new-password"
                            className="auth-input"
                            placeholder="••••••••"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            required
                          />
                          <button
                            type="button"
                            className="auth-eye-btn"
                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                            aria-label={
                              showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                            }
                          >
                            {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        </div>
                      </div>

                      <label className="auth-checkbox-row" htmlFor="login-agreed">
                        <input
                          id="login-agreed"
                          type="checkbox"
                          name="agreed"
                          checked={formData.agreed}
                          onChange={handleChange}
                        />
                        <span>
                          I agree to the <Link to="/privacy-policy">Privacy Policy</Link> and{' '}
                          <Link to="/terms-and-conditions">Terms &amp; Conditions</Link>.
                        </span>
                      </label>
                    </>
                  )}

                  <button type="submit" className="auth-submit-btn" disabled={isLoading}>
                    {isLoading ? (
                      'Please wait...'
                    ) : mode === 'forgot' ? (
                      'Send Reset Link'
                    ) : mode === 'login' ? (
                      <>
                        Sign In <ArrowRight size={17} />
                      </>
                    ) : (
                      <>
                        Create Account <ArrowRight size={17} />
                      </>
                    )}
                  </button>

                  {mode === 'forgot' && (
                    <button
                      type="button"
                      className="auth-link-btn"
                      style={{ textAlign: 'center', marginTop: '4px' }}
                      onClick={() => switchMode('login')}
                    >
                      &larr; Back to Sign In
                    </button>
                  )}
                </form>

                {mode === 'login' && (
                  <div className="auth-demo-box">
                    <div className="auth-demo-title">Quick Demo Login Fill</div>
                    <div className="auth-demo-grid">
                      {DEMO_ACCOUNTS.map((account) => (
                        <button
                          key={account.email}
                          type="button"
                          className="auth-demo-pill"
                          onClick={() => handleDemoFill(account)}
                        >
                          <strong>{account.label}</strong>
                          <span>{account.email}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="auth-footer">
                  {mode === 'login' ? (
                    <>
                      Don&apos;t have an account?{' '}
                      <button type="button" onClick={() => switchMode('signup')}>
                        Create Account
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button type="button" onClick={() => switchMode('login')}>
                        Sign In
                      </button>
                    </>
                  )}
                  <div style={{ marginTop: '10px' }}>
                    Want to sell plants?{' '}
                    <Link to="/seller-signup">Register as a Seller</Link>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
