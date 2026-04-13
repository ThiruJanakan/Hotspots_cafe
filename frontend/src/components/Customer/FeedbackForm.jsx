import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Star, Send, MessageSquareText } from 'lucide-react';

const FeedbackForm = ({ onSubmit }) => {
  const [ratings, setRatings] = useState({ quality: 0, service: 0, cleanliness: 0 });
  const [email, setEmail] = useState('');
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const categories = [
    { key: 'quality', label: 'Shake Quality' },
    { key: 'service', label: 'Service Speed' },
    { key: 'cleanliness', label: 'Store Cleanliness' }
  ];

  const handleRating = (key, value) => {
    setRatings(prev => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      alert('Please enter a valid email address!');
      return;
    }
    if (Object.values(ratings).some(r => r === 0)) {
      alert('Please rate all categories!');
      return;
    }
    setSubmitted(true);
    setTimeout(() => {
      onSubmit({ ratings, comment });
    }, 1500);
  };

  return (
    <div className="max-w-md mx-auto h-full flex flex-col items-center justify-center p-12 bg-white rounded-[40px] shadow-2xl animate-fade-in border border-black/5 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-black via-gold to-black" />
      <div className="text-center mb-10">
        <div className="w-16 h-16 bg-gold/10 rounded-2xl flex items-center justify-center mx-auto mb-6 text-gold shadow-inner">
          <MessageSquareText size={32} />
        </div>
        <h2 className="text-4xl font-black text-black mb-3 tracking-tighter text-center">Tell us how we did!</h2>
        <p className="text-gray-500 font-semibold tracking-wider uppercase text-xs text-center">Your opinion matters to us</p>

        <div className="mt-8 space-y-3">
          <label className="text-[10px] font-black text-black uppercase tracking-widest ml-1 opacity-60">Your Email Address (Required)</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-gray-50 border-2 border-gray-100 text-black px-6 py-4 rounded-2xl focus:outline-none focus:border-gold focus:ring-4 focus:ring-gold/10 transition font-bold"
            placeholder="name@example.com"
            required
          />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="w-full space-y-10">
        <div className="space-y-8">
          {categories.map((cat, idx) => (
            <motion.div
              key={cat.key}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="flex flex-col items-center"
            >
              <label className="text-sm font-black text-black mb-4 uppercase tracking-[0.2em]">{cat.label}</label>
              <div className="flex gap-3">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => handleRating(cat.key, star)}
                    className={`p-1.5 transition-all hover:scale-125 ${ratings[cat.key] >= star ? 'text-gold fill-gold' : 'text-gray-200'}`}
                  >
                    <Star fill={ratings[cat.key] >= star ? 'currentColor' : 'none'} size={36} strokeWidth={ratings[cat.key] >= star ? 0 : 2} />
                  </button>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

        <div className="space-y-3">
          <label className="text-xs font-black text-black uppercase tracking-[0.2em]">Add your thoughts</label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full p-4 rounded-2xl border-2 border-gray-100 focus:border-gold focus:ring-4 focus:ring-gold/10 outline-none transition-all resize-none bg-gray-50 text-black font-semibold text-sm h-32"
            placeholder="What could we do better?"
          />
        </div>

        <button
          type="submit"
          className="w-full btn-primary justify-center py-5 text-lg rounded-2xl shadow-xl shadow-gold/20 hover:scale-[1.02] active:scale-[0.98] transition-all font-black tracking-widest bg-black text-gold border-2 border-gold"
        >
          {submitted ? 'THANK YOU!' : 'SUBMIT & SPIN TO WIN!'}
        </button>
      </form>

      <div className="mt-12 flex flex-col items-center gap-2 opacity-30">
         <p className="text-[10px] font-black tracking-[0.3em] uppercase text-black">Visit ID: ORD-X1Y2Z3</p>
         <div className="h-1 w-24 bg-black rounded-full" />
      </div>
    </div>
  );
};

export default FeedbackForm;
