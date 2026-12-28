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
      message: `Archive review from "${fb.customer_name}"?`,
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
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Customer Feedback</h1>
          <p className="text-xs text-slate-500 mt-0.5">Manage guest ratings and open the customer feedback form</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowArchived((v) => !v)}
            className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
              showArchived
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Archive size={13} /> {showArchived ? 'Archived On' : 'Show Archived'}
          </button>
          {onOpenCustomerForm && (
            <button
              onClick={onOpenCustomerForm}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <ExternalLink size={13} /> Open Customer Form
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase text-slate-500 block">Active Reviews</span>
            <p className="text-2xl font-bold text-slate-900 mt-1">{activeItems.length}</p>
          </div>
          <MessageSquareHeart size={24} className="text-amber-600" />
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase text-slate-500 block">Average Rating</span>
            <p className="text-2xl font-bold text-amber-700 mt-1">{avgRating} / 5.0</p>
          </div>
          <Star size={24} className="text-amber-500" fill="currentColor" />
        </div>
      </div>

      {loading ? (
        <p className="py-12 text-center text-xs text-slate-400">Loading feedback...</p>
      ) : items.length === 0 ? (
        <p className="py-12 text-center text-sm text-slate-500">No feedback entries found.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((fb) => {
            const isArchived = Boolean(fb.deleted_at);
            return (
              <div
                key={fb.id}
                className={`bg-white border rounded-xl p-5 space-y-2.5 ${
                  isArchived ? 'border-amber-200 bg-amber-50/40 opacity-75' : 'border-slate-200'
                }`}
              >
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      {fb.customer_name}
                      {isArchived && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-amber-100 text-amber-800 uppercase">
                          Archived
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {fb.email ? `${fb.email} • ` : ''}
                      {new Date(fb.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-1">
                      <Star size={12} fill="currentColor" /> {fb.rating}/5
                    </span>
                    {!isArchived ? (
                      <button
                        onClick={() => handleSoftDelete(fb)}
                        className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={13} />
                      </button>
                    ) : (
                      <button
                        onClick={() => handleRestore(fb)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-semibold flex items-center gap-1"
                      >
                        <RotateCcw size={12} /> Restore
                      </button>
                    )}
                  </div>
                </div>

                {(fb.quality_rating || fb.service_rating || fb.cleanliness_rating) && (
                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-600">
                    {fb.quality_rating && (
                      <span className="px-2 py-0.5 rounded bg-slate-100">Quality: {fb.quality_rating}/5</span>
                    )}
                    {fb.service_rating && (
                      <span className="px-2 py-0.5 rounded bg-slate-100">Service: {fb.service_rating}/5</span>
                    )}
                    {fb.cleanliness_rating && (
                      <span className="px-2 py-0.5 rounded bg-slate-100">Cleanliness: {fb.cleanliness_rating}/5</span>
                    )}
                  </div>
                )}

                <p className="text-xs text-slate-700 leading-relaxed">{fb.comment || 'No written comment.'}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default FeedbackHub;
