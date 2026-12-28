import React, { useState } from 'react';
import { motion, useAnimation } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Gift, RefreshCw, Smartphone, Award } from 'lucide-react';

const SpinningWheel = ({ onComplete, isManager }) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [result, setResult] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [rewards, setRewards] = useState([
    { label: '10% OFF', color: '#0a0a0a', textColor: '#d4af37' },
    { label: 'FREE TOPPING', color: '#d4af37', textColor: '#0a0a0a' },
    { label: 'BOGO', color: '#0a0a0a', textColor: '#d4af37' },
    { label: 'FREE UPSIZE', color: '#d4af37', textColor: '#0a0a0a' },
    { label: '5% OFF', color: '#0a0a0a', textColor: '#d4af37' },
    { label: 'SURPRISE!', color: '#d4af37', textColor: '#0a0a0a' }
  ]);
  const controls = useAnimation();

  const spin = async () => {
    if (isSpinning) return;
    setIsSpinning(true);

    const randomDegrees = 1800 + Math.floor(Math.random() * 360);
    const stopIdx = Math.floor(((360 - (randomDegrees % 360)) / (360 / rewards.length)) % rewards.length);

    await controls.start({
      rotate: randomDegrees,
      transition: { duration: 5, ease: [0.45, 0.05, 0.55, 0.95] }
    });

    const winningReward = rewards[stopIdx];
    const promoCode = `SHK-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    setResult({ ...winningReward, code: promoCode });
    setIsSpinning(false);

    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#0a0a0a', '#d4af37', '#ffffff']
    });
  };

  return (
    <div className="flex flex-col items-center justify-center p-12 text-center animate-fade-in max-w-xl mx-auto h-full overflow-hidden">
      <motion.div
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="mb-12"
      >
        <div className="w-16 h-16 bg-black rounded-2xl flex items-center justify-center mx-auto mb-6 text-gold shadow-2xl">
          <Award size={32} />
        </div>
        <h2 className="text-4xl font-black text-black mb-3 tracking-tighter uppercase">Test your luck!</h2>
        <p className="text-gray-500 font-bold tracking-widest text-xs uppercase">Spin the gold to win the gold</p>
      </motion.div>

      <div className="relative mb-16 px-4">
        {/* Pointer */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-6 z-30 text-black drop-shadow-xl">
          <svg width="48" height="48" viewBox="0 0 48 48">
            <path d="M24 48 L0 0 L48 0 Z" fill="currentColor" stroke="#d4af37" strokeWidth="4" />
          </svg>
        </div>

         {/* Wheel container */}
        <div className="relative p-6 rounded-full bg-black shadow-3xl border-4 border-gold/20">
          <motion.div
            animate={controls}
            className="w-96 h-96 rounded-full border-8 border-gold shadow-inner relative overflow-hidden"
            style={{ transformOrigin: 'center' }}
          >
            {rewards.map((reward, i) => (
              <div
                key={i}
                className="absolute top-0 left-0 w-full h-full"
                style={{
                  transform: `rotate(${i * (360 / rewards.length)}deg)`,
                  clipPath: `polygon(50% 50%, 50% 0%, ${50 + 100 * Math.tan(Math.PI / rewards.length)}% 0%)`,
                  backgroundColor: reward.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  className="font-black text-xs uppercase tracking-widest absolute"
                  style={{
                    color: reward.textColor,
                    top: '20%',
                    left: '50%',
                    transform: 'translateX(-50%) rotate(0deg)',
                    writingMode: 'vertical-rl',
                    textOrientation: 'upright'
                  }}
                >
                  {reward.label}
                </div>
              </div>
            ))}
            {/* Glossy Overlay */}
            <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent pointer-events-none" />
          </motion.div>
          {/* Center Pin */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-black border-4 border-gold z-20 shadow-2xl flex items-center justify-center">
             <div className="w-4 h-4 rounded-full bg-gold shadow-[0_0_15px_rgba(212,175,55,1)]" />
          </div>
        </div>
      </div>

      {isManager && !isSpinning && !result && (
        <button 
          onClick={() => setIsEditing(true)}
          className="mb-8 p-3 bg-white border border-black text-black rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-black hover:text-gold transition"
        >
          Manage Wheel Prizes
        </button>
      )}

      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-3xl p-8 max-w-lg w-full max-h-[80vh] overflow-y-auto"
          >
            <h3 className="text-2xl font-black mb-6 text-black uppercase">Edit Prizes</h3>
            <div className="space-y-4">
              {rewards.map((reward, i) => (
                <div key={i} className="flex gap-4 items-center">
                  <div className="w-10 h-10 rounded-lg shrink-0 border border-black/10" style={{ backgroundColor: reward.color }} />
                  <input 
                    type="text" 
                    value={reward.label}
                    onChange={(e) => {
                      const newRewards = [...rewards];
                      newRewards[i].label = e.target.value;
                      setRewards(newRewards);
                    }}
                    className="flex-1 bg-gray-50 border border-black/10 p-3 rounded-xl font-bold text-black"
                  />
                </div>
              ))}
            </div>
            <button 
              onClick={() => setIsEditing(false)}
              className="w-full mt-8 bg-black text-gold py-4 rounded-2xl font-black uppercase tracking-widest"
            >
              Save & Close
            </button>
          </motion.div>
        </div>
      )}

      {!result ? (
        <button
          onClick={spin}
          disabled={isSpinning}
          className={`px-16 py-5 rounded-2xl text-xl font-black shadow-2xl flex items-center gap-4 transition-all tracking-[0.2em] relative group ${isSpinning ? 'opacity-50 cursor-not-allowed bg-gray-200' : 'bg-black text-gold hover:scale-[1.05] border-2 border-gold active:scale-95'}`}
        >
          {isSpinning ? <RefreshCw className="animate-spin text-black" size={24} /> : <Gift size={24} />}
          {isSpinning ? 'SPINNING...' : 'SPIN TO WIN!'}
          <div className="absolute inset-0 bg-gold/10 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity blur" />
        </button>
      ) : (
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-black text-white p-10 rounded-[40px] shadow-3xl border-4 border-gold relative overflow-hidden flex flex-col items-center"
        >
          <div className="absolute top-0 right-0 p-8 opacity-5">
            <Gift size={120} strokeWidth={4} />
          </div>
          <p className="text-xs font-black text-gold mb-4 tracking-[0.3em] uppercase">WINNER REVEALED</p>
          <h3 className="text-5xl font-black text-white mb-6 uppercase tracking-tighter leading-none">{result.label}</h3>
          <div className="bg-white/5 border border-gold/30 p-6 rounded-3xl font-mono text-3xl font-black tracking-[0.2em] mb-8 w-full text-center text-gold shadow-inner">
            {result.code}
          </div>
          <p className="text-xs text-gray-400 mb-8 px-8 font-bold tracking-wider leading-relaxed">Present this signature code on your next visit to reclaim your premium reward.</p>
          <button
            onClick={() => onComplete(result)}
            className="w-full bg-gold text-black font-black py-4 rounded-2xl tracking-[0.2em] uppercase text-sm hover:brightness-110 shadow-xl transition-all"
          >
            RETURN TO TERMINAL
          </button>
        </motion.div>
      )}

      <div className="mt-12 flex items-center gap-3 text-black/20">
        <Smartphone size={16} />
        <p className="text-[10px] uppercase font-bold tracking-[0.3em]">Premium Experience Verified</p>
      </div>
    </div>
  );
};

export default SpinningWheel;
