import React, { useState, useEffect } from 'react';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  Loader2,
  Store,
  Wifi,
  WifiOff,
  ArrowRight
} from 'lucide-react';
import { apiRequest, setAuthSession, HEALTH_URL } from '../../utils/api';
import { PWAInstallButton, OfflineBanner } from '../Common/PWAStatus';

const REMEMBERED_USER_KEY = 'mr_shakers_remembered_username';

const Login = ({ onLogin }) => {
  const [username, setUsername] = useState(() => localStorage.getItem(REMEMBERED_USER_KEY) || '');
  const [password, setPassword] = useState('');
  const [rememberUsername, setRememberUsername] = useState(() => Boolean(localStorage.getItem(REMEMBERED_USER_KEY)));
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverStatus, setServerStatus] = useState('checking');

  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const res = await fetch(HEALTH_URL);
        if (active) setServerStatus(res.ok ? 'online' : 'offline');
      } catch {
        if (active) setServerStatus('offline');
      }
    };
    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const validate = () => {
    const errs = {};
    if (!username.trim()) {
      errs.username = 'Username is required.';
    } else if (username.trim().length < 2) {
      errs.username = 'Username must be at least 2 characters.';
    }
    if (!password) {
      errs.password = 'Password is required.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const cleanUser = username.trim();
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        auth: false,
        body: {
          username: cleanUser,
          password
        }
      });

      if (rememberUsername) {
        localStorage.setItem(REMEMBERED_USER_KEY, cleanUser);
      } else {
        localStorage.removeItem(REMEMBERED_USER_KEY);
      }

      setAuthSession(data.token, data.user);
      onLogin(data.user);
    } catch (err) {
      setError(err.message || 'Invalid username or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-[420px] mb-3 flex items-center justify-between gap-2">
        <OfflineBanner />
        <div className="ml-auto">
          <PWAInstallButton />
        </div>
      </div>
      <div className="w-full max-w-[420px] bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
        {/* Header */}
        <div className="bg-slate-900 px-6 py-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <Store size={20} />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white leading-none">
                MR. SHAKERS
              </h1>
              <p className="text-xs text-slate-400 mt-1">POS Login Portal</p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
              serverStatus === 'online'
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60'
                : serverStatus === 'offline'
                  ? 'bg-red-950/80 text-red-300 border-red-700/60'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            {serverStatus === 'online' ? <Wifi size={11} /> : <WifiOff size={11} />}
            {serverStatus === 'online' ? 'Online' : serverStatus === 'offline' ? 'Offline' : '...'}
          </span>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="p-6 sm:p-7 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Username
            </label>
            <div className="relative">
              <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (fieldErrors.username) setFieldErrors((p) => ({ ...p, username: '' }));
                }}
                placeholder="Enter username"
                className={`w-full bg-slate-50 border ${
                  fieldErrors.username
                    ? 'border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:ring-amber-200 focus:border-amber-500'
                } rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition`}
              />
            </div>
            {fieldErrors.username && (
              <p className="text-xs text-red-600 font-medium mt-1">{fieldErrors.username}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                }}
                placeholder="Enter password"
                className={`w-full bg-slate-50 border ${
                  fieldErrors.password
                    ? 'border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:ring-amber-200 focus:border-amber-500'
                } rounded-xl pl-10 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="text-xs text-red-600 font-medium mt-1">{fieldErrors.password}</p>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none pt-0.5">
            <input
              type="checkbox"
              checked={rememberUsername}
              onChange={(e) => setRememberUsername(e.target.checked)}
              className="w-4 h-4 accent-amber-500 rounded"
            />
            Remember username
          </label>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-medium px-3.5 py-2.5 rounded-xl">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer shadow-xs"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Signing In...
              </>
            ) : (
              <>
                Sign In <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>
      </div>

      <p className="text-xs text-slate-400 mt-5">
        Branch #01 • Authorized POS Access Only
      </p>
    </div>
  );
};

export default Login;
