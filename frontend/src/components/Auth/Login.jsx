import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, User, ShieldCheck, Eye, EyeOff, ArrowLeft } from 'lucide-react';

const Login = ({ onLogin, onBack }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (username === 'Shakers123' && password === 'Jana123') {
      onLogin();
    } else {
      setError('Invalid credentials. Please try again.');
    }
  };

  return (
    <div className="h-screen w-full flex items-center justify-center bg-black relative overflow-hidden selection:bg-gold selection:text-black noise-bg font-sans">
      
      {/* 1. Back Button */}
      <button 
        onClick={onBack}
        className="absolute top-12 left-12 z-50 flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.4em] text-white/30 hover:text-gold transition-all group"
      >
        <div className="w-8 h-8 rounded-full border border-white/5 flex items-center justify-center group-hover:border-gold/50 group-hover:bg-gold/5 transition-all">
          <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
        </div>
        Back to Sanctuary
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
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="w-full max-w-lg mx-6 relative z-10"
      >
        <div className="glass-card p-12 md:p-20 rounded-[80px] border border-white/10 shadow-[0_40px_100px_rgba(0,0,0,0.8)] relative overflow-hidden">
          
          {/* subtle pattern overlay */}
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]" />

          <div className="flex flex-col items-center mb-16 text-center relative z-10">
            <motion.div 
              whileHover={{ rotate: 12, scale: 1.1 }}
              className="w-24 h-24 bg-gold-vibrant rounded-[32px] flex items-center justify-center shadow-[0_20px_50px_rgba(197,160,89,0.3)] mb-10 gold-glow"
            >
              <ShieldCheck size={48} className="text-black" />
            </motion.div>
            
            <h1 className="text-5xl font-serif font-black tracking-tighter text-white mb-4 uppercase italic">
              Access <span className="text-gold-vibrant not-italic">Vault.</span>
            </h1>
            <p className="text-white/30 font-black uppercase tracking-[0.6em] text-[9px]">Management Portal • authorized only</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-10 relative z-10">
            <div className="space-y-4">
              <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.4em] ml-2">Manager Identifier</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none text-white/20 group-focus-within:text-gold-vibrant transition-colors">
                  <User size={18} />
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-white/[0.03] border border-white/10 text-white pl-16 pr-6 py-5 rounded-3xl focus:outline-none focus:border-gold-vibrant/50 focus:bg-white/[0.05] transition-all font-medium placeholder:text-white/10"
                  placeholder="Enter Portal ID"
                  required
                />
              </div>
            </div>

            <div className="space-y-4">
              <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.4em] ml-2">Security Key</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none text-white/20 group-focus-within:text-gold-vibrant transition-colors">
                  <Lock size={18} />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white/[0.03] border border-white/10 text-white pl-16 pr-16 py-5 rounded-3xl focus:outline-none focus:border-gold-vibrant/50 focus:bg-white/[0.05] transition-all font-medium placeholder:text-white/10"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-6 flex items-center text-white/20 hover:text-gold-vibrant transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-red-400 text-[10px] font-black uppercase tracking-widest text-center bg-red-500/5 py-4 rounded-2xl border border-red-500/10"
              >
                {error}
              </motion.div>
            )}

            <button
              type="submit"
              className="w-full py-6 bg-gold-vibrant text-black rounded-3xl font-black uppercase tracking-[0.3em] shadow-[0_20px_50px_rgba(238,193,112,0.3)] hover:scale-[1.02] hover:shadow-[0_25px_60px_rgba(238,193,112,0.4)] active:scale-95 transition-all text-[11px] mt-4 gold-glow"
            >
              Authorize Entry
            </button>
          </form>

          <div className="mt-16 text-center">
            <div className="h-px w-12 bg-white/5 mx-auto mb-6" />
            <p className="text-[8px] font-black text-white/10 uppercase tracking-[0.8em]">Level 4 Encryption Active</p>
          </div>
        </div>

        {/* Decorative elements outside card */}
        <div className="absolute -bottom-20 -right-20 opacity-[0.02] select-none pointer-events-none">
          <h2 className="text-[200px] font-serif font-black italic text-white rotate-12 leading-none uppercase">Shaker</h2>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
