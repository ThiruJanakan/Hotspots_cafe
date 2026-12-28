import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, User, ShieldCheck, Eye, EyeOff, ArrowLeft, Loader2 } from 'lucide-react';
import { apiRequest, setAuthSession } from '../../utils/api';

const Login = ({ onLogin, onBack }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const errs = {};
    if (!username.trim()) {
      errs.username = 'Manager or staff username is required.';
    } else if (username.trim().length < 2) {
      errs.username = 'Username must be at least 2 characters.';
    }
    if (!password) {
      errs.password = 'Security key is required.';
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
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        auth: false,
        body: {
          username: username.trim(),
          password
        }
      });

      setAuthSession(data.token, data.user);
      onLogin(data.user);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-black relative overflow-hidden selection:bg-gold selection:text-black noise-bg font-sans py-12">
      {/* 1. Back Button */}
      <button
        type="button"
        onClick={onBack}
        className="absolute top-8 left-8 md:top-12 md:left-12 z-50 flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.4em] text-white/40 hover:text-gold transition-all group"
      >
        <div className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center group-hover:border-gold/50 group-hover:bg-gold/5 transition-all">
          <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
        </div>
        Back to Lounge
      </button>

      {/* 2. Atmospheric Decorators */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-50">
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-gold/5 blur-[160px] rounded-full" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-gold/10 blur-[200px] rounded-full" />
      </div>

      {/* 3. Login Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="w-full max-w-lg mx-6 relative z-10"
      >
        <div className="glass-card p-10 md:p-16 rounded-[56px] border border-white/10 shadow-[0_40px_100px_rgba(0,0,0,0.8)] relative overflow-hidden">
          <div className="flex flex-col items-center mb-12 text-center relative z-10">
            <motion.div
              whileHover={{ rotate: 12, scale: 1.08 }}
              className="w-20 h-20 bg-gold-vibrant rounded-[28px] flex items-center justify-center shadow-[0_20px_50px_rgba(197,160,89,0.3)] mb-8 gold-glow"
            >
              <ShieldCheck size={40} className="text-black" />
            </motion.div>

            <h1 className="text-4xl md:text-5xl font-serif font-black tracking-tighter text-white mb-3 uppercase italic">
              Access <span className="text-gold-vibrant not-italic">Vault.</span>
            </h1>
            <p className="text-white/30 font-black uppercase tracking-[0.5em] text-[9px]">
              Management Portal • Authorized Personnel
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-7 relative z-10">
            <div className="space-y-2.5">
              <label className="text-[10px] font-black text-white/50 uppercase tracking-[0.35em] ml-2 block">
                Portal Username
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none text-white/25 group-focus-within:text-gold-vibrant transition-colors">
                  <User size={18} />
                </div>
                <input
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (fieldErrors.username) setFieldErrors((p) => ({ ...p, username: '' }));
                  }}
                  className={`w-full bg-white/[0.03] border ${
                    fieldErrors.username ? 'border-red-500/60' : 'border-white/10'
                  } text-white pl-16 pr-6 py-4 rounded-2xl focus:outline-none focus:border-gold-vibrant/50 focus:bg-white/[0.05] transition-all font-medium placeholder:text-white/20`}
                  placeholder="Enter Portal ID"
                />
              </div>
              {fieldErrors.username && (
                <p className="text-[10px] text-red-400 font-semibold ml-2">{fieldErrors.username}</p>
              )}
            </div>

            <div className="space-y-2.5">
              <label className="text-[10px] font-black text-white/50 uppercase tracking-[0.35em] ml-2 block">
                Security Key
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none text-white/25 group-focus-within:text-gold-vibrant transition-colors">
                  <Lock size={18} />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                  }}
                  className={`w-full bg-white/[0.03] border ${
                    fieldErrors.password ? 'border-red-500/60' : 'border-white/10'
                  } text-white pl-16 pr-14 py-4 rounded-2xl focus:outline-none focus:border-gold-vibrant/50 focus:bg-white/[0.05] transition-all font-medium placeholder:text-white/20`}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-5 flex items-center text-white/30 hover:text-gold-vibrant transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="text-[10px] text-red-400 font-semibold ml-2">{fieldErrors.password}</p>
              )}
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-red-400 text-xs font-semibold text-center bg-red-500/10 py-3.5 px-4 rounded-2xl border border-red-500/20"
              >
                {error}
              </motion.div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-5 bg-gold-vibrant text-black rounded-2xl font-black uppercase tracking-[0.3em] shadow-[0_20px_50px_rgba(238,193,112,0.3)] hover:brightness-110 active:scale-[0.99] transition-all text-[11px] mt-2 gold-glow flex items-center justify-center gap-3 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Verifying Credentials...
                </>
              ) : (
                'Authorize Entry'
              )}
            </button>
          </form>

          <div className="mt-10 text-center space-y-3">
            <div className="h-px w-12 bg-white/10 mx-auto" />
            <p className="text-[8px] font-black text-white/25 uppercase tracking-[0.5em]">
              Token-Authenticated Session • Scrypt Protected
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
