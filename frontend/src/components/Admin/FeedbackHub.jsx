import React, { useState, useEffect, useCallback } from 'react';
import { Star, Trash2, RotateCcw, Archive, MessageSquareHeart, ExternalLink } from 'lucide-react';
import { apiRequest } from '../../utils/api';
import { useUI } from '../Common/UIContext';

const FeedbackHub = ({ onOpenCustomerForm }) => {
  const { notify, confirmAction } = useUI();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);

  const fetchFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest(`/feedback?includeDeleted=${showArchived ? 'true' : 'false'}`);
      setItems(Array.isArray(data) ? data : []);
    } catch (error) {
      notify.error(error.message || 'Failed to load customer feedback.');
    } finally {
      setLoading(false);
    }
  }, [showArchived, notify]);

  useEffect(() => {
    fetchFeedback();
  }, [fetchFeedback]);

  const handleSoftDelete = async (fb) => {
    const ok = await confirmAction({
      title: 'Archive Feedback?',
      message: `Archive review from "${fb.customer_name}"? You can restore it anytime.`,
      confirmLabel: 'Archive',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await apiRequest(`/feedback/${fb.id}`, { method: 'DELETE' });
      notify.success('Feedback archived.');
      fetchFeedback();
    } catch (error) {
      notify.error(error.message || 'Failed to archive feedback.');
    }
  };

  const handleRestore = async (fb) => {
    try {
      await apiRequest(`/feedback/${fb.id}/restore`, { method: 'PATCH' });
      notify.success('Feedback restored.');
      fetchFeedback();
    } catch (error) {
      notify.error(error.message || 'Failed to restore feedback.');
    }
  };

  const activeItems = items.filter((i) => !i.deleted_at);
  const avgRating =
    activeItems.length > 0
      ? (activeItems.reduce((sum, i) => sum + Number(i.rating || 0), 0) / activeItems.length).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-8 pb-24 max-w-[1600px] mx-auto">
      <div className="flex flex-wrap justify-between items-end gap-6">
        <div>
          <span className="text-[9px] font-black text-gold/50 uppercase tracking-[0.5em] block mb-2">
            Guest Experience
          </span>
          <h1 className="text-4xl md:text-5xl font-serif font-black italic text-white uppercase tracking-tighter leading-none">
            Feedback <span className="text-gold-vibrant not-italic">Hub.</span>
          </h1>
          <p className="text-white/40 text-xs uppercase tracking-[0.25em] mt-2">
            Review customer ratings, manage guestbook entries & launch customer kiosk form
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setShowArchived((v) => !v)}
            className={`px-4 py-3 rounded-2xl border text-[10px] font-black uppercase tracking-wider flex items-center gap-2 ${
              showArchived
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
            }`}
          >
            <Archive size={14} /> {showArchived ? 'Showing Archived' : 'Show Archived'}
          </button>
          {onOpenCustomerForm && (
            <button
              onClick={onOpenCustomerForm}
              className="px-6 py-3 rounded-2xl bg-gold-vibrant text-black text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:brightness-110"
            >
              <ExternalLink size={14} /> Open Customer Form
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="glass-card p-6 rounded-[28px] border border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40 block mb-1">
              Active Reviews
            </span>
            <p className="text-3xl font-serif font-black italic text-white">{activeItems.length}</p>
          </div>
          <MessageSquareHeart size={28} className="text-gold-vibrant opacity-60" />
        </div>
        <div className="glass-card p-6 rounded-[28px] border border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40 block mb-1">
              Average Rating
            </span>
            <p className="text-3xl font-serif font-black italic text-gold-vibrant">{avgRating} / 5.0</p>
          </div>
          <Star size={28} className="text-gold-vibrant" fill="currentColor" />
        </div>
      </div>

      {loading ? (
        <p className="py-16 text-center text-xs uppercase tracking-[0.4em] text-white/30">Loading Feedback...</p>
      ) : items.length === 0 ? (
        <p className="py-16 text-center text-sm text-white/40">No feedback entries found.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {items.map((fb) => {
            const isArchived = Boolean(fb.deleted_at);
            return (
              <div
                key={fb.id}
                className={`glass-card p-6 rounded-[28px] border space-y-3 ${
                  isArchived ? 'border-amber-500/20 opacity-60' : 'border-white/10'
                }`}
              >
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      {fb.customer_name}
                      {isArchived && (
                        <span className="text-[9px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 uppercase">
                          Archived
                        </span>
                      )}
                    </h3>
                    <p className="text-[11px] text-white/40">
                      {fb.email ? `${fb.email} • ` : ''}
                      {new Date(fb.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-xl bg-gold-vibrant/15 text-gold-vibrant text-xs font-black flex items-center gap-1">
                      <Star size={12} fill="currentColor" /> {fb.rating}/5
                    </span>
                    {!isArchived ? (
                      <button
                        onClick={() => handleSoftDelete(fb)}
                        className="p-2 rounded-lg bg-white/5 text-red-400 hover:bg-red-500 hover:text-white"
                      >
                        <Trash2 size={13} />
                      </button>
                    ) : (
                      <button
                        onClick={() => handleRestore(fb)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-[10px] font-bold flex items-center gap-1"
                      >
                        <RotateCcw size={12} /> Restore
                      </button>
                    )}
                  </div>
                </div>

                {(fb.quality_rating || fb.service_rating || fb.cleanliness_rating) && (
                  <div className="flex flex-wrap gap-2 text-[10px] text-white/55">
                    {fb.quality_rating && (
                      <span className="px-2.5 py-1 rounded-lg bg-white/5">Quality: {fb.quality_rating}/5</span>
                    )}
                    {fb.service_rating && (
                      <span className="px-2.5 py-1 rounded-lg bg-white/5">Service: {fb.service_rating}/5</span>
                    )}
                    {fb.cleanliness_rating && (
                      <span className="px-2.5 py-1 rounded-lg bg-white/5">Cleanliness: {fb.cleanliness_rating}/5</span>
                    )}
                  </div>
                )}

                <p className="text-xs text-white/70 leading-relaxed">{fb.comment || 'No written comment.'}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default FeedbackHub;
