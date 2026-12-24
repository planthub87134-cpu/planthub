// PlantHub — Auth Context

import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase, isDemoMode } from '../lib/supabase';

const AuthContext = createContext(null);

const USER_STORAGE_KEY = 'planthub_user';
const LOCAL_USERS_KEY = 'planthub_registered_users';

// Demo users for quick testing & fallback when Supabase isn't configured
const DEMO_USERS = {
  customer: {
    id: 'demo-customer',
    email: 'user@example.com',
    name: 'John Doe',
    role: 'customer',
    phone: '555-1234',
    password: 'user123',
  },
  manager: {
    id: 'demo-manager',
    email: 'manager@planthub.com',
    name: 'Plant Manager',
    role: 'manager',
    phone: '555-5678',
    password: 'manager123',
  },
  admin: {
    id: 'demo-admin',
    email: 'admin@planthub.com',
    name: 'Admin User',
    role: 'admin',
    phone: '555-9012',
    password: 'admin123',
  },
  agent: {
    id: 'demo-agent',
    email: 'agent@planthub.com',
    name: 'Support Agent',
    role: 'agent',
    phone: '555-3333',
    password: 'agent123',
  },
};

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch { }
}

function safeRemoveStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch { }
}

function safeReadJson(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    safeRemoveStorage(key);
    return fallback;
  }
}

function stripPassword(userObj) {
  if (!userObj) return null;
  const { password: _password, ...safe } = userObj;
  return safe;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function formatSupabaseUser(sbUser) {
  return {
    id: sbUser.id,
    email: sbUser.email,
    name:
      sbUser.user_metadata?.name ||
      sbUser.user_metadata?.full_name ||
      sbUser.email?.split('@')[0] ||
      'User',
    role: sbUser.user_metadata?.role || 'customer',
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

function isLocalFallbackUser(userObj) {
  if (!userObj?.id) return false;
  if (Object.values(DEMO_USERS).some((u) => u.id === userObj.id)) return true;
  return String(userObj.id).startsWith('local-user-');
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => stripPassword(safeReadJson(USER_STORAGE_KEY, null)));
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(!isDemoMode);

  useEffect(() => {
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
        if (sbSession?.user) {
          const formatted = formatSupabaseUser(sbSession.user);
          setUser(formatted);
          safeSetStorage(USER_STORAGE_KEY, JSON.stringify(formatted));
        }
      })
      .catch(() => { })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, sbSession) => {
      if (!mounted) return;
      setSession(sbSession);
      if (sbSession?.user) {
        const formatted = formatSupabaseUser(sbSession.user);
        setUser(formatted);
        safeSetStorage(USER_STORAGE_KEY, JSON.stringify(formatted));
      } else {
        const saved = safeReadJson(USER_STORAGE_KEY, null);
        if (!isLocalFallbackUser(saved)) {
          setUser(null);
          safeRemoveStorage(USER_STORAGE_KEY);
        }
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const persistLocalUser = (userData) => {
    const cleanEmail = normalizeEmail(userData.email);
    const savedUsers = safeReadJson(LOCAL_USERS_KEY, []);
    const users = Array.isArray(savedUsers) ? savedUsers : [];

    if (users.some((u) => normalizeEmail(u.email) === cleanEmail)) {
      return {
        user: null,
        error: { message: 'An account with this email already exists. Please sign in instead.' },
      };
    }

    const storedUser = {
      id: 'local-user-' + Date.now(),
      name: String(userData.name || '').trim(),
      email: cleanEmail,
      phone: String(userData.phone || '').trim(),
      role: userData.role || 'customer',
      password: userData.password,
    };

    users.push(storedUser);
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));

    const safeUser = stripPassword(storedUser);
    setUser(safeUser);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(safeUser));
    return { user: safeUser, error: null, needsEmailConfirmation: false };
  };

  const register = async (userData) => {
    const cleanEmail = normalizeEmail(userData.email);
    const cleanName = String(userData.name || '').trim();
    const cleanPhone = String(userData.phone || '').trim();
    const role = userData.role || 'customer';

    if (isDemoMode || !supabase) {
      return persistLocalUser({ ...userData, email: cleanEmail, name: cleanName, phone: cleanPhone, role });
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: userData.password,
        options: {
          data: {
            name: cleanName,
            role,
            phone: cleanPhone,
          },
        },
      });

      if (error) {
        return { user: null, error: { message: formatAuthError(error) } };
      }

      if (data?.session?.user) {
        const formatted = formatSupabaseUser(data.session.user);
        setSession(data.session);
        setUser(formatted);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(formatted));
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

    const findLocalMatch = () => {
      const demoUser = Object.values(DEMO_USERS).find(
        (u) => normalizeEmail(u.email) === cleanEmail && u.password === cleanPass
      );
      if (demoUser) return stripPassword(demoUser);

      const savedUsers = safeReadJson(LOCAL_USERS_KEY, []);
      if (Array.isArray(savedUsers)) {
        const foundUser = savedUsers.find(
          (u) => normalizeEmail(u.email) === cleanEmail && u.password === cleanPass
        );
        if (foundUser) return stripPassword(foundUser);
      }
      return null;
    };

    if (isDemoMode || !supabase) {
      const matched = findLocalMatch();
      if (matched) {
        setUser(matched);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(matched));
        return { user: matched, error: null };
      }
      return { user: null, error: { message: 'Invalid email or password.' } };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPass,
      });

      if (error) {
        const fallbackUser = findLocalMatch();
        if (fallbackUser) {
          setUser(fallbackUser);
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(fallbackUser));
          return { user: fallbackUser, error: null };
        }
        return { user: null, error: { message: formatAuthError(error) } };
      }

      const formattedUser = formatSupabaseUser(data.user);
      setSession(data.session);
      setUser(formattedUser);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(formattedUser));
      return { user: formattedUser, error: null };
    } catch (err) {
      const fallbackUser = findLocalMatch();
      if (fallbackUser) {
        setUser(fallbackUser);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(fallbackUser));
        return { user: fallbackUser, error: null };
      }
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
    localStorage.removeItem(USER_STORAGE_KEY);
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

  // Stub functions return explicit error instead of fake success
  const signUp = async (userData) => register(userData || {});
  const signIn = async (email, password) => login(email, password);
  const signInWithGoogle = async () => ({ error: { message: 'Google sign-in is not enabled yet.' } });
  const signInWithPhone = async () => ({ error: { message: 'Phone OTP sign-in is not enabled yet.' } });
  const verifyOtp = async () => ({ error: { message: 'OTP verification is not enabled yet.' } });
  const demoLogin = () => { };

  const value = {
    user,
    session,
    loading,
    isDemoMode,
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
