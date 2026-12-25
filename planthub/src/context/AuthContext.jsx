// PlantHub — Auth Context (Hardened: Admin access strictly via verified Supabase session)

import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase, isDemoMode } from '../lib/supabase';

const AuthContext = createContext(null);

const USER_STORAGE_KEY = 'planthub_user';

// Optional comma-separated allowlist of verified admin emails from env (e.g. VITE_ADMIN_EMAILS=owner@gmail.com)
const ADMIN_EMAILS = String(import.meta.env.VITE_ADMIN_EMAILS || '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function safeRemoveStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

function isVerifiedAdminSession(sbUser) {
  if (!sbUser) return false;
  // app_metadata can ONLY be modified server-side (Supabase Dashboard / Service Role key),
  // never by users during signUp or updateUser.
  if (sbUser.app_metadata?.role === 'admin') return true;
  const email = normalizeEmail(sbUser.email);
  return Boolean(email && sbUser.email_confirmed_at && ADMIN_EMAILS.includes(email));
}

function formatSupabaseUser(sbUser) {
  const admin = isVerifiedAdminSession(sbUser);
  return {
    id: sbUser.id,
    email: sbUser.email,
    name:
      sbUser.user_metadata?.name ||
      sbUser.user_metadata?.full_name ||
      sbUser.email?.split('@')[0] ||
      'User',
    // Never trust user-writable user_metadata.role for privileged access
    role: admin ? 'admin' : 'customer',
    isAdmin: admin,
    phone: sbUser.user_metadata?.phone || '',
  };
}

function formatAuthError(error) {
  const msg = (error?.message || '').toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check and try again.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Please confirm your email address before signing in. Check your inbox.';
  }
  if (msg.includes('already registered')) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Unable to reach the server. Please check your internet connection.';
  }
  return error?.message || 'Authentication failed. Please try again.';
}

export function AuthProvider({ children }) {
  // Never bootstrap privileged roles from localStorage — always wait for Supabase session verification
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(!isDemoMode);

  useEffect(() => {
    // Purge any stale legacy localStorage admin spoofing entries
    safeRemoveStorage(USER_STORAGE_KEY);

    if (isDemoMode || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data: { session: sbSession } }) => {
        if (!mounted) return;
        setSession(sbSession);
        setUser(sbSession?.user ? formatSupabaseUser(sbSession.user) : null);
      })
      .catch(() => {
        if (!mounted) return;
        setSession(null);
        setUser(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, sbSession) => {
      if (!mounted) return;
      setSession(sbSession);
      setUser(sbSession?.user ? formatSupabaseUser(sbSession.user) : null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const register = async (userData) => {
    const cleanEmail = normalizeEmail(userData.email);
    const cleanName = String(userData.name || '').trim();
    const cleanPhone = String(userData.phone || '').trim();

    if (isDemoMode || !supabase) {
      return {
        user: null,
        error: { message: 'Authentication server is not configured.' },
      };
    }

    try {
      // Public signup ALWAYS creates a standard customer account — never admin/manager/agent
      const metadata = {
        name: cleanName,
        phone: cleanPhone,
      };
      if (userData.storeName) metadata.storeName = String(userData.storeName).trim();
      if (userData.gstId) metadata.gstId = String(userData.gstId).trim();
      if (userData.sellerApplication) metadata.sellerApplication = true;

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: userData.password,
        options: { data: metadata },
      });

      if (error) {
        return { user: null, error: { message: formatAuthError(error) } };
      }

      if (data?.session?.user) {
        const formatted = formatSupabaseUser(data.session.user);
        setSession(data.session);
        setUser(formatted);
        return { user: formatted, error: null, needsEmailConfirmation: false };
      }

      return {
        user: null,
        error: null,
        needsEmailConfirmation: true,
      };
    } catch (err) {
      return { user: null, error: { message: formatAuthError(err) } };
    }
  };

  const login = async (email, password) => {
    const cleanEmail = normalizeEmail(email);
    const cleanPass = String(password || '');

    if (isDemoMode || !supabase) {
      return {
        user: null,
        error: { message: 'Authentication server is not configured.' },
      };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPass,
      });

      if (error) {
        return { user: null, error: { message: formatAuthError(error) } };
      }

      const formattedUser = formatSupabaseUser(data.user);
      setSession(data.session);
      setUser(formattedUser);
      safeSetStorage('planthub_last_email', cleanEmail);
      return { user: formattedUser, error: null };
    } catch (err) {
      return { user: null, error: { message: formatAuthError(err) } };
    }
  };

  const resetPassword = async (email) => {
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { error: { message: 'Please enter a valid email address.' } };
    }

    if (isDemoMode || !supabase) {
      return {
        error: {
          message: 'Password reset emails require Supabase auth to be connected. Please contact support.',
        },
      };
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) {
        return { error: { message: formatAuthError(error) } };
      }
      return { error: null };
    } catch (err) {
      return { error: { message: formatAuthError(err) } };
    }
  };

  const signOut = async () => {
    safeRemoveStorage(USER_STORAGE_KEY);
    setUser(null);
    setSession(null);
    if (!isDemoMode && supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore network errors on sign out
      }
    }
  };

  // Explicit errors on unimplemented methods (no fake success)
  const signUp = async (userData) => register(userData || {});
  const signIn = async (email, password) => login(email, password);
  const signInWithGoogle = async () => ({ error: { message: 'Google sign-in is not enabled yet.' } });
  const signInWithPhone = async () => ({ error: { message: 'Phone OTP sign-in is not enabled yet.' } });
  const verifyOtp = async () => ({ error: { message: 'OTP verification is not enabled yet.' } });
  const demoLogin = () => {};

  const isAdmin = Boolean(user?.isAdmin && session?.user && isVerifiedAdminSession(session.user));

  const value = {
    user,
    session,
    loading,
    isDemoMode,
    isAdmin,
    register,
    login,
    resetPassword,
    signUp,
    signIn,
    signInWithGoogle,
    signInWithPhone,
    verifyOtp,
    signOut,
    demoLogin,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
