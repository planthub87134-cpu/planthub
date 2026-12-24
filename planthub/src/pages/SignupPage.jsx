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
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useNavigate, Navigate, Link } from 'react-router';

export default function SignupPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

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

  if (user) {
    return <Navigate to="/profile" replace />;
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanName = formData.name.trim();
    const cleanEmail = formData.email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !formData.password || !formData.confirmPassword) {
      setError('Please fill in all mandatory fields.');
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
      setError('You must agree to the Privacy Policy and Terms & Conditions.');
      return;
    }

    setIsLoading(true);
    const { error: regError, needsEmailConfirmation } = await register({
      name: cleanName,
      email: cleanEmail,
      phone: formData.phone.trim(),
      password: formData.password,
    });
    setIsLoading(false);

    if (regError) {
      setError(regError.message);
      return;
    }

    if (needsEmailConfirmation) {
      setSuccessMsg(
        'Account created! Please check your email inbox to confirm your email before signing in.'
      );
      return;
    }

    navigate('/profile', { replace: true });
  };

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ maxWidth: '480px' }}>
        <div className="auth-topbar" style={{ marginBottom: 'var(--space-4)' }}>
          <Link to="/" className="auth-back-link">
            <ArrowLeft size={16} /> Back to Home
          </Link>
        </div>

        <div className="auth-header">
          <div
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '50%',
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
            Create Your Account
          </h1>
          <p className="auth-subtitle">Join PlantHub to start shopping &amp; tracking orders</p>
        </div>

        {error && (
          <div className="auth-alert auth-alert-error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="auth-alert auth-alert-success" role="status">
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <div>
              <p>{successMsg}</p>
              <Link to="/login" style={{ fontWeight: 700, textDecoration: 'underline' }}>
                Go to Sign In
              </Link>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="auth-field">
            <label className="auth-label" htmlFor="signup-name">
              Full Name
            </label>
            <div className="auth-input-wrap">
              <span className="auth-input-icon">
                <User size={18} />
              </span>
              <input
                id="signup-name"
                type="text"
                name="name"
                autoComplete="name"
                className="auth-input"
                placeholder="John Doe"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="signup-email">
              Email Address
            </label>
            <div className="auth-input-wrap">
              <span className="auth-input-icon">
                <Mail size={18} />
              </span>
              <input
                id="signup-email"
                type="email"
                name="email"
                autoComplete="email"
                className="auth-input"
                placeholder="you@gmail.com"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="signup-phone">
              Mobile Number
            </label>
            <div className="auth-input-wrap">
              <span className="auth-input-icon">
                <Phone size={18} />
              </span>
              <input
                id="signup-phone"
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

          <div className="auth-field">
            <label className="auth-label" htmlFor="signup-password">
              Password
            </label>
            <div className="auth-input-wrap">
              <span className="auth-input-icon">
                <Lock size={18} />
              </span>
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="new-password"
                className="auth-input"
                placeholder="Min. 6 characters"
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

          <div className="auth-field">
            <label className="auth-label" htmlFor="signup-confirm">
              Confirm Password
            </label>
            <div className="auth-input-wrap">
              <span className="auth-input-icon">
                <Lock size={18} />
              </span>
              <input
                id="signup-confirm"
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
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <label className="auth-checkbox-row" htmlFor="signup-agreed">
            <input
              type="checkbox"
              name="agreed"
              id="signup-agreed"
              checked={formData.agreed}
              onChange={handleChange}
            />
            <span>
              I agree to the <Link to="/privacy-policy">Privacy Policy</Link> and{' '}
              <Link to="/terms-and-conditions">Terms &amp; Conditions</Link>.
            </span>
          </label>

          <button type="submit" className="auth-submit-btn" disabled={isLoading}>
            {isLoading ? (
              'Creating Account...'
            ) : (
              <>
                Register &amp; Continue <ArrowRight size={17} />
              </>
            )}
          </button>

          <div className="auth-footer">
            Already have an account? <Link to="/login">Sign In</Link>
            <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--border-light)' }}>
              Want to sell on PlantHub? <Link to="/seller-signup">Register as a Seller</Link>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
