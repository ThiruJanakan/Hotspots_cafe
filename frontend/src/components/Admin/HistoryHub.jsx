import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import {
  CalendarDays,
  ClipboardList,
  CalendarRange,
  BarChart2,
  FileText,
  Search,
  Eye,
  Ban,
  RotateCcw,
  Trash2,
  Archive,
  X
} from 'lucide-react';
import { apiRequest, formatCurrency } from '../../utils/api';
import { useUI } from '../Common/UIContext';

const DailySalesHistory = lazy(() => import('./DailySalesHistory'));
const WeeklyReport = lazy(() => import('./WeeklyReport'));
const MonthlyReport = lazy(() => import('./MonthlyReport'));
const ReportsCenter = lazy(() => import('./ReportsCenter'));

const ReportTabFallback = () => (
  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
    Loading report...
  </div>
);

const OrderLogsPanel = () => {
  const { notify, confirmAction } = useUI();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderItems, setOrderItems] = useState([]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (dateFilter) qs.set('date', dateFilter);
      if (statusFilter) qs.set('status', statusFilter);
      if (showArchived) qs.set('includeDeleted', 'true');
      const data = await apiRequest(`/orders?${qs.toString()}`);
      setOrders(Array.isArray(data) ? data : []);
    } catch (error) {
      notify.error(error.message || 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [search, dateFilter, statusFilter, showArchived, notify]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const inspectOrder = async (ord) => {
    setSelectedOrder(ord);
    setOrderItems([]);
    try {
      const items = await apiRequest(`/orders/${ord.id}/items`);
      setOrderItems(Array.isArray(items) ? items : []);
    } catch (err) {
      notify.error(err.message || 'Failed to load order items.');
    }
  };

  const handleToggleCancel = async (ord) => {
    const nextStatus = ord.status === 'cancelled' ? 'delivered' : 'cancelled';
    if (nextStatus === 'cancelled') {
      const ok = await confirmAction({
        title: 'Cancel Order?',
        message: `Mark #ORD-${String(ord.id).padStart(3, '0')} as cancelled?`,
        confirmLabel: 'Cancel Order',
        variant: 'danger'
      });
      if (!ok) return;
    }
    try {
      await apiRequest(`/orders/${ord.id}/status`, { method: 'PATCH', body: { status: nextStatus } });
      notify.success(`Order updated to ${nextStatus}.`);
      fetchOrders();
    } catch (err) {
      notify.error(err.message || 'Failed to update status.');
    }
  };

  const handleSoftDelete = async (ord) => {
    const ok = await confirmAction({
      title: 'Archive Order?',
      message: `Archive #ORD-${String(ord.id).padStart(3, '0')}? You can restore it anytime.`,
      confirmLabel: 'Archive',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await apiRequest(`/orders/${ord.id}`, { method: 'DELETE' });
      notify.success('Order archived.');
      fetchOrders();
    } catch (err) {
      notify.error(err.message || 'Failed to archive order.');
    }
  };

  const handleRestore = async (ord) => {
    try {
      await apiRequest(`/orders/${ord.id}/restore`, { method: 'PATCH' });
      notify.success('Order restored.');
      fetchOrders();
    } catch (err) {
      notify.error(err.message || 'Failed to restore order.');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900">All Order Logs</h2>
        <p className="text-xs text-slate-500">Search individual transactions, inspect items, or soft-archive/restore orders</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order # or item name..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-xs outline-none focus:border-amber-500"
          />
        </div>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs outline-none"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs outline-none"
        >
          <option value="">All Statuses</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
          <option value="pending">Pending</option>
        </select>

        <button
          onClick={() => setShowArchived((v) => !v)}
          className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
            showArchived
              ? 'bg-amber-50 border-amber-300 text-amber-800'
              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Archive size={13} /> {showArchived ? 'Archived On' : 'Show Archived'}
        </button>

        {(search || dateFilter || statusFilter) && (
          <button
            onClick={() => {
              setSearch('');
              setDateFilter('');
              setStatusFilter('');
            }}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            Clear
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <p className="py-12 text-center text-xs text-slate-400">Loading order logs...</p>
        ) : orders.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No matching orders found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-3">Date &amp; Time</th>
                  <th className="py-3 px-3 text-center">Units</th>
                  <th className="py-3 px-3">Payment</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right">Discount</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((ord) => {
                  const isArchived = Boolean(ord.deleted_at);
                  return (
                    <tr key={ord.id} className={isArchived ? 'bg-amber-50/40 opacity-70' : 'hover:bg-slate-50'}>
                      <td className="py-3 px-4 font-bold text-amber-700">#ORD-{String(ord.id).padStart(3, '0')}</td>
                      <td className="py-3 px-3 text-slate-600">
                        {ord.order_date} •{' '}
                        {new Date(ord.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-3 px-3 text-center text-slate-700">{ord.units_count || 0}</td>
                      <td className="py-3 px-3 uppercase text-[11px] text-slate-500">{ord.payment_method}</td>
                      <td className="py-3 px-3 text-center">
                        {isArchived ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold uppercase">
                            Archived
                          </span>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                              ord.status === 'cancelled'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {ord.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-500 tabular-nums">
                        {formatCurrency(ord.discount_amount || 0, 0)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900 tabular-nums">
                        {formatCurrency(ord.total_price, 0)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => inspectOrder(ord)}
                            title="View Items"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                          >
                            <Eye size={13} />
                          </button>
                          {!isArchived ? (
                            <>
                              <button
                                onClick={() => handleToggleCancel(ord)}
                                title={ord.status === 'cancelled' ? 'Restore Status' : 'Cancel Order'}
                                className="p-1.5 rounded-lg border border-slate-200 text-amber-700 hover:bg-amber-50"
                              >
                                {ord.status === 'cancelled' ? <RotateCcw size={13} /> : <Ban size={13} />}
                              </button>
                              <button
                                onClick={() => handleSoftDelete(ord)}
                                title="Archive Order"
                                className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => handleRestore(ord)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-semibold flex items-center gap-1"
                            >
                              <RotateCcw size={12} /> Restore
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedOrder && (
        <div className="fixed inset-0 z-[220] flex items-center justify-center p-4">
          <div onClick={() => setSelectedOrder(null)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" />
          <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-slate-200 mb-4">
              <div>
                <span className="text-xs font-bold text-amber-700">#ORD-{String(selectedOrder.id).padStart(3, '0')}</span>
                <h3 className="text-base font-bold text-slate-900">{selectedOrder.order_date}</h3>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="p-1.5 text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto mb-4">
              {orderItems.map((it, idx) => (
                <div key={idx} className="flex justify-between bg-slate-50 border border-slate-100 rounded-lg p-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{it.name}</p>
                    <p className="text-slate-500">
                      {it.quantity} × {formatCurrency(it.unit_price, 0)}
                    </p>
                  </div>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatCurrency(it.quantity * it.unit_price, 0)}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-between items-center text-sm font-bold text-slate-900">
              <span>Total Settlement</span>
              <span>{formatCurrency(selectedOrder.total_price, 0)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const HistoryHub = ({ onJumpToPOS, defaultTab = 'daily' }) => {
  const [subTab, setSubTab] = useState(defaultTab);

  useEffect(() => {
    setSubTab(defaultTab);
  }, [defaultTab]);

  const tabs = [
    { id: 'daily', label: 'Daily Sales (By Day)', icon: CalendarDays },
    { id: 'orders', label: 'All Order Logs', icon: ClipboardList },
    { id: 'weekly', label: 'Weekly Report', icon: CalendarRange },
    { id: 'monthly', label: 'Monthly P&L Report', icon: BarChart2 },
    { id: 'reports', label: 'Report Generator (PDF / CSV)', icon: FileText }
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex flex-wrap gap-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
              subTab === tab.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <tab.icon size={14} />
            {tab.label}
          </button>
        ))}
      </div>

      <Suspense fallback={<ReportTabFallback />}>
        {subTab === 'daily' && <DailySalesHistory onJumpToPOS={onJumpToPOS} />}
        {subTab === 'orders' && <OrderLogsPanel />}
        {subTab === 'weekly' && <WeeklyReport />}
        {subTab === 'monthly' && <MonthlyReport />}
        {subTab === 'reports' && <ReportsCenter />}
      </Suspense>
    </div>
  );
};

export default HistoryHub;
