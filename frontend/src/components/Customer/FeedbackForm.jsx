import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Star, MessageSquareText, ArrowLeft, Loader2 } from 'lucide-react';
import { apiRequest } from '../../utils/api';
import { useUI } from '../Common/UIContext';
import SpinningWheel from './SpinningWheel';

const FeedbackForm = ({ onCancel, onSubmitted }) => {
  const { notify } = useUI();
  const [ratings, setRatings] = useState({ quality: 0, service: 0, cleanliness: 0 });
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showWheel, setShowWheel] = useState(false);
  const [errors, setErrors] = useState({});

  const categories = [
    { key: 'quality', label: 'Shake Quality' },
    { key: 'service', label: 'Service Speed' },
    { key: 'cleanliness', label: 'Store Cleanliness' }
  ];

  const handleRating = (key, value) => {
    setRatings((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, ratings: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if (Object.values(ratings).some((r) => r === 0)) {
      errs.ratings = 'Please rate all three categories from 1 to 5 stars.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await apiRequest('/feedback', {
        method: 'POST',
        auth: false,
        body: {
          customer_name: customerName.trim() || undefined,
          email: email.trim(),
          ratings,
          comment: comment.trim()
        }
      });
      notify.success('Feedback received! Spin the wheel for your VIP reward.');
      setShowWheel(true);
    } catch (err) {
      notify.error(err.message || 'Unable to submit feedback right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (showWheel) {
    return (
      <div className="min-h-screen bg-white py-12 px-4 flex flex-col items-center justify-center">
        <SpinningWheel
          onComplete={() => {
            if (onSubmitted) onSubmitted();
            else if (onCancel) onCancel();
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 py-12 px-4 flex items-center justify-center relative">
      {onCancel && (
        <button
          onClick={onCancel}
          className="absolute top-6 left-6 flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3.5 py-2 rounded-lg shadow-2xs"
        >
          <ArrowLeft size={14} /> Back to POS
        </button>
      )}

      <div className="max-w-lg w-full p-10 bg-white rounded-[40px] shadow-2xl border border-black/5 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-black via-gold to-black" />
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gold/10 rounded-2xl flex items-center justify-center mx-auto mb-5 text-gold shadow-inner">
            <MessageSquareText size={32} />
          </div>
          <h2 className="text-4xl font-black text-black mb-2 tracking-tighter">Tell us how we did!</h2>
          <p className="text-gray-500 font-semibold tracking-wider uppercase text-xs">
            Your opinion matters to us
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-black/70 uppercase tracking-widest ml-1">
                Your Name
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full bg-gray-50 border-2 border-gray-100 text-black px-4 py-3.5 rounded-2xl focus:outline-none focus:border-gold transition font-semibold text-sm"
                placeholder="Alex Rivera"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-black/70 uppercase tracking-widest ml-1">
                Email Address *
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((p) => ({ ...p, email: '' }));
                }}
                className={`w-full bg-gray-50 border-2 ${
                  errors.email ? 'border-red-400' : 'border-gray-100'
                } text-black px-4 py-3.5 rounded-2xl focus:outline-none focus:border-gold transition font-semibold text-sm`}
                placeholder="name@example.com"
              />
              {errors.email && <p className="text-[11px] text-red-600 font-semibold ml-1">{errors.email}</p>}
            </div>
          </div>

          <div className="space-y-6 pt-2">
            {categories.map((cat, idx) => (
              <motion.div
                key={cat.key}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.08 }}
                className="flex flex-col items-center"
              >
                <label className="text-xs font-black text-black mb-2 uppercase tracking-[0.2em]">
                  {cat.label}
                </label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => handleRating(cat.key, star)}
                      className={`p-1 transition-all hover:scale-125 ${
                        ratings[cat.key] >= star ? 'text-gold' : 'text-gray-200'
                      }`}
                    >
                      <Star
                        fill={ratings[cat.key] >= star ? 'currentColor' : 'none'}
                        size={32}
                        strokeWidth={ratings[cat.key] >= star ? 0 : 2}
                      />
                    </button>
                  ))}
                </div>
              </motion.div>
            ))}
            {errors.ratings && (
              <p className="text-xs text-red-600 font-semibold text-center">{errors.ratings}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-black/70 uppercase tracking-widest ml-1">
              Add your thoughts
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="w-full p-4 rounded-2xl border-2 border-gray-100 focus:border-gold outline-none transition-all resize-none bg-gray-50 text-black font-medium text-sm h-28"
              placeholder="What could we do better?"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-4 text-sm rounded-2xl shadow-xl hover:scale-[1.01] active:scale-[0.99] transition-all font-black tracking-widest bg-black text-gold border-2 border-gold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : null}
            {isSubmitting ? 'SUBMITTING...' : 'SUBMIT & SPIN TO WIN!'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default FeedbackForm;
