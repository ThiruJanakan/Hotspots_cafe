import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CalendarDays,
  TrendingUp,
  ShoppingBag,
  Download,
  X,
  Eye,
  Ban,
  Trash2,
  RefreshCw,
  ArrowRight,
  FileSpreadsheet,
  RotateCcw
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { apiRequest, formatCurrency, getTodayDateStr } from '../../utils/api';
import { useUI } from '../Common/UIContext';

const DailySalesHistory = ({ onJumpToPOS }) => {
  const { notify, confirmAction } = useUI();
  const [preset, setPreset] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [history, setHistory] = useState({ days: [], totals: {} });
  const [loading, setLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState(null);
  const [dayDetails, setDayDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const applyPreset = (key) => {
    setPreset(key);
    const today = getTodayDateStr();
    const now = new Date();
    const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    if (key === 'today') {
      setStartDate(today);
      setEndDate(today);
    } else if (key === '7d') {
      const s = new Date(now);
      s.setDate(now.getDate() - 6);
      setStartDate(fmt(s));
      setEndDate(today);
    } else if (key === '30d') {
      const s = new Date(now);
      s.setDate(now.getDate() - 29);
      setStartDate(fmt(s));
      setEndDate(today);
    } else if (key === 'month') {
      setStartDate(`${today.slice(0, 7)}-01`);
      setEndDate(today);
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const query = qs.toString() ? `?${qs.toString()}` : '';
      const data = await apiRequest(`/orders/daily-history${query}`);
      setHistory({
        days: Array.isArray(data?.days) ? data.days : [],
        totals: data?.totals || {}
      });
    } catch (error) {
      notify.error(error.message || 'Failed to load daily sales history.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, notify]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const inspectDay = async (dateStr) => {
    setSelectedDate(dateStr);
    setDetailsLoading(true);
    setDayDetails(null);
    try {
      const data = await apiRequest(`/orders/daily-details/${dateStr}`);
      setDayDetails(data);
    } catch (error) {
      notify.error(error.message || 'Failed to load day details.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleCancelOrder = async (orderId) => {
    const ok = await confirmAction({
      title: 'Cancel Order?',
      message: `Mark #ORD-${String(orderId).padStart(3, '0')} as cancelled? It will be excluded from active revenue while preserving audit records.`,
      confirmLabel: 'Mark Cancelled',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await apiRequest(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { status: 'cancelled' }
      });
      notify.success('Order marked cancelled.');
      if (selectedDate) inspectDay(selectedDate);
      fetchHistory();
    } catch (error) {
      notify.error(error.message || 'Failed to update order status.');
    }
  };

  const handleSoftDeleteOrder = async (orderId) => {
    const ok = await confirmAction({
      title: 'Archive Order?',
      message: `Archive #ORD-${String(orderId).padStart(3, '0')} from active logs?`,
      confirmLabel: 'Archive Order',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await apiRequest(`/orders/${orderId}`, { method: 'DELETE' });
      notify.success('Order archived safely.');
      if (selectedDate) inspectDay(selectedDate);
      fetchHistory();
    } catch (error) {
      notify.error(error.message || 'Failed to archive order.');
    }
  };

  const handleRestoreOrderStatus = async (orderId) => {
    try {
      await apiRequest(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { status: 'delivered' }
      });
      notify.success('Order restored to active delivered status.');
      if (selectedDate) inspectDay(selectedDate);
      fetchHistory();
    } catch (error) {
      notify.error(error.message || 'Failed to restore order.');
    }
  };

  const exportDailyHistoryCSV = () => {
    const rows = [
      ['Date', 'Active Orders', 'Cancelled Orders', 'Units Sold', 'Discounts', 'Net Sales', 'Day Costs', 'Net Cashflow'],
      ...history.days.map((d) => [
        d.date,
        d.active_orders,
        d.cancelled_orders,
        d.units_sold,
        d.discounts,
        d.net_sales,
        (d.purchase_cost || 0) + (d.operating_expense || 0),
        d.net_cashflow
      ])
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mr-shakers-daily-sales-${getTodayDateStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportDailyHistoryPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.setTextColor(184, 150, 87);
    doc.text('MR. SHAKERS — DAILY SALES HISTORY', 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 28);

    const body = history.days.map((d) => [
      d.date,
      d.active_orders,
      d.units_sold,
      formatCurrency(d.discounts, 0),
      formatCurrency(d.net_sales, 0),
      formatCurrency(d.purchase_cost + d.operating_expense, 0),
      formatCurrency(d.net_cashflow, 0)
    ]);

    autoTable(doc, {
      startY: 35,
      head: [['Date', 'Orders', 'Units', 'Discounts', 'Net Sales', 'Day Costs', 'Net Cashflow']],
      body,
      theme: 'grid',
      headStyles: { fillColor: [184, 150, 87], textColor: [0, 0, 0], fontStyle: 'bold' },
      styles: { fontSize: 8.5 }
    });

    doc.save(`mr-shakers-daily-sales-${getTodayDateStr()}.pdf`);
  };

  const exportSingleDayPDF = () => {
    if (!dayDetails) return;
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.setTextColor(184, 150, 87);
    doc.text(`MR. SHAKERS — DAY REPORT (${dayDetails.date})`, 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(90);
    doc.text(
      `Orders: ${dayDetails.summary.orders_count} | Units Sold: ${dayDetails.summary.units_sold} | Net Sales: ${formatCurrency(dayDetails.summary.net_sales, 0)}`,
      14,
      28
    );

    autoTable(doc, {
      startY: 36,
      head: [['Item Sold', 'Category', 'Units', 'Revenue']],
      body: dayDetails.items_breakdown.map((i) => [
        i.name,
        i.category,
        i.units_sold,
        formatCurrency(i.gross_revenue, 0)
      ]),
      theme: 'grid',
      headStyles: { fillColor: [184, 150, 87], textColor: [0, 0, 0] },
      styles: { fontSize: 9 }
    });

    doc.save(`mr-shakers-day-${dayDetails.date}.pdf`);
  };

  const formatWeekday = (dateStr) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC'
    });
  };

  const chartData = [...history.days]
    .slice(0, 30)
    .reverse()
    .map((d) => ({
      date: d.date.slice(5),
      sales: Number(d.net_sales) || 0,
      costs: Number((d.purchase_cost || 0) + (d.operating_expense || 0))
    }));

  const { totals } = history;

  return (
    <div className="space-y-8 pb-24 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-end gap-6">
        <div>
          <span className="text-[9px] font-black text-gold/50 uppercase tracking-[0.5em] block mb-2">
            Day-by-Day Ledger
          </span>
          <h1 className="text-4xl md:text-5xl font-serif font-black italic text-white uppercase tracking-tighter leading-none">
            Daily Sales <span className="text-gold-vibrant not-italic">History.</span>
          </h1>
          <p className="text-white/40 text-xs uppercase tracking-[0.25em] mt-2">
            Track daily revenue, units sold, order counts & inspect any calendar day
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {onJumpToPOS && (
            <button
              onClick={onJumpToPOS}
              className="px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white hover:bg-white/10 text-[10px] font-black uppercase tracking-widest flex items-center gap-2"
            >
              Add Sale Entry <ArrowRight size={14} />
            </button>
          )}
          <button
            onClick={exportDailyHistoryCSV}
            disabled={history.days.length === 0}
            className="px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white/75 hover:text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2 disabled:opacity-40"
          >
            <FileSpreadsheet size={15} /> CSV
          </button>
          <button
            onClick={exportDailyHistoryPDF}
            disabled={history.days.length === 0}
            className="px-6 py-3.5 rounded-2xl bg-gold-vibrant text-black text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:brightness-110 disabled:opacity-40"
          >
            <Download size={15} /> Export PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-5 rounded-[28px] border border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Days' },
            { id: 'today', label: 'Today' },
            { id: '7d', label: 'Last 7 Days' },
            { id: '30d', label: 'Last 30 Days' },
            { id: 'month', label: 'This Month' }
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p.id)}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                preset === p.id ? 'bg-gold-vibrant text-black' : 'bg-white/5 text-white/50 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-white/40 uppercase font-bold">From</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setPreset('custom');
                setStartDate(e.target.value);
              }}
              className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-white/40 uppercase font-bold">To</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setPreset('custom');
                setEndDate(e.target.value);
              }}
              className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none"
            />
          </div>
          <button
            onClick={fetchHistory}
            className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-white/50 hover:text-gold-vibrant"
            title="Refresh"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="glass-card p-6 rounded-[28px] border border-white/10">
          <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40 block mb-2">
            Active Days
          </span>
          <p className="text-3xl font-serif font-black italic text-white">{totals.total_days || 0}</p>
        </div>
        <div className="glass-card p-6 rounded-[28px] border border-white/10">
          <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40 block mb-2">
            Total Orders / Units
          </span>
          <p className="text-3xl font-serif font-black italic text-white">
            {totals.total_orders || 0}{' '}
            <span className="text-sm text-white/40 not-italic font-sans">({totals.total_units || 0} items)</span>
          </p>
        </div>
        <div className="glass-card p-6 rounded-[28px] border border-white/10">
          <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40 block mb-2">
            Net Sales Revenue
          </span>
          <p className="text-3xl font-serif font-black italic text-gold-vibrant">
            {formatCurrency(totals.total_revenue || 0, 0)}
          </p>
        </div>
        <div className="glass-card p-6 rounded-[28px] border border-white/10">
          <span className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40 block mb-2">
            Net Cashflow (Sales - Costs)
          </span>
          <p
            className={`text-3xl font-serif font-black italic ${
              (totals.net_cashflow || 0) >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {formatCurrency(totals.net_cashflow || 0, 0)}
          </p>
        </div>
      </div>

      {/* Daily Sales Chart */}
      {chartData.length > 0 && (
        <div className="glass-card p-8 rounded-[36px] border border-white/10">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-xl font-serif font-black italic text-white uppercase flex items-center gap-2">
                <TrendingUp size={18} className="text-gold-vibrant" /> Daily Sales vs Costs
              </h2>
              <p className="text-[10px] text-white/35 uppercase tracking-widest mt-1">
                Showing up to last 30 active days in filter
              </p>
            </div>
          </div>
          <div className="w-full h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="date" stroke="rgba(255,255,255,0.4)" fontSize={11} />
                <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0c0c0c',
                    borderColor: 'rgba(238,193,112,0.3)',
                    borderRadius: '14px',
                    fontSize: '12px'
                  }}
                />
                <Bar dataKey="sales" name="Net Sales (Rs.)" fill="#eec170" radius={[8, 8, 0, 0]} />
                <Bar dataKey="costs" name="Purchases + Expenses (Rs.)" fill="#ef4444" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Day-by-Day Table */}
      <div className="glass-card p-8 rounded-[36px] border border-white/10 overflow-x-auto">
        <h2 className="text-xl font-serif font-black italic text-white uppercase mb-6 flex items-center gap-2">
          <CalendarDays size={18} className="text-gold-vibrant" /> Daily Breakdown
        </h2>
        {loading ? (
          <p className="py-12 text-center text-xs uppercase tracking-[0.4em] text-white/30">Loading days...</p>
        ) : history.days.length === 0 ? (
          <p className="py-12 text-center text-sm text-white/40">No sales or expense entries found for this date range.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/10 text-[10px] font-black text-white/30 uppercase tracking-widest">
                <th className="pb-4">Calendar Day</th>
                <th className="pb-4 text-center">Orders</th>
                <th className="pb-4 text-center">Units Sold</th>
                <th className="pb-4 text-right">Discounts</th>
                <th className="pb-4 text-right">Net Sales</th>
                <th className="pb-4 text-right">Day Costs</th>
                <th className="pb-4 text-right">Net Cashflow</th>
                <th className="pb-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {history.days.map((day) => {
                const dayCosts = (day.purchase_cost || 0) + (day.operating_expense || 0);
                return (
                  <tr
                    key={day.date}
                    onClick={() => inspectDay(day.date)}
                    className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                  >
                    <td className="py-4">
                      <span className="font-bold text-white block">{formatWeekday(day.date)}</span>
                      <span className="text-[10px] text-white/35">{day.date}</span>
                    </td>
                    <td className="py-4 text-center">
                      <span className="px-2.5 py-1 rounded-full bg-white/5 text-white font-bold">
                        {day.active_orders}
                      </span>
                      {day.cancelled_orders > 0 && (
                        <span className="ml-1.5 text-[10px] text-red-400">({day.cancelled_orders} void)</span>
                      )}
                    </td>
                    <td className="py-4 text-center text-white/75 font-semibold">{day.units_sold}</td>
                    <td className="py-4 text-right text-white/50">{formatCurrency(day.discounts, 0)}</td>
                    <td className="py-4 text-right font-black text-gold-vibrant">{formatCurrency(day.net_sales, 0)}</td>
                    <td className="py-4 text-right text-red-400/80">{formatCurrency(dayCosts, 0)}</td>
                    <td
                      className={`py-4 text-right font-black ${
                        day.net_cashflow >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {formatCurrency(day.net_cashflow, 0)}
                    </td>
                    <td className="py-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          inspectDay(day.date);
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-gold-vibrant/10 border border-gold-vibrant/25 text-gold-vibrant hover:bg-gold-vibrant hover:text-black text-[10px] font-black uppercase inline-flex items-center gap-1.5 transition-all"
                      >
                        <Eye size={12} /> View Day
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Selected Day Drill-Down Modal */}
      <AnimatePresence>
        {selectedDate && (
          <div className="fixed inset-0 z-[220] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedDate(null)}
              className="absolute inset-0 bg-black/85 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="relative w-full max-w-4xl bg-[#0C0C0C] border border-white/10 rounded-[36px] p-8 max-h-[90vh] overflow-y-auto shadow-2xl space-y-6"
            >
              <div className="flex flex-wrap justify-between items-center gap-4 border-b border-white/10 pb-5">
                <div>
                  <span className="text-[9px] font-black uppercase tracking-[0.4em] text-gold-vibrant block mb-1">
                    Daily Sales Audit
                  </span>
                  <h3 className="text-3xl font-serif font-black italic text-white">
                    {formatWeekday(selectedDate)}
                  </h3>
                </div>
                <div className="flex items-center gap-3">
                  {dayDetails && (
                    <button
                      onClick={exportSingleDayPDF}
                      className="px-4 py-2.5 rounded-xl bg-gold-vibrant/15 border border-gold-vibrant/30 text-gold-vibrant text-[10px] font-black uppercase flex items-center gap-2"
                    >
                      <Download size={13} /> Day PDF
                    </button>
                  )}
                  <button
                    onClick={() => setSelectedDate(null)}
                    className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {detailsLoading || !dayDetails ? (
                <p className="py-16 text-center text-xs uppercase tracking-[0.4em] text-white/30">
                  Loading Day Details...
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-white/[0.03] border border-white/5 rounded-2xl p-4">
                      <span className="text-[9px] uppercase text-white/40 font-black block">Net Sales</span>
                      <span className="text-xl font-black text-gold-vibrant">
                        {formatCurrency(dayDetails.summary.net_sales, 0)}
                      </span>
                    </div>
                    <div className="bg-white/[0.03] border border-white/5 rounded-2xl p-4">
                      <span className="text-[9px] uppercase text-white/40 font-black block">Orders / Units</span>
                      <span className="text-xl font-black text-white">
                        {dayDetails.summary.orders_count} / {dayDetails.summary.units_sold}
                      </span>
                    </div>
                    <div className="bg-white/[0.03] border border-white/5 rounded-2xl p-4">
                      <span className="text-[9px] uppercase text-white/40 font-black block">Avg Ticket</span>
                      <span className="text-xl font-black text-white">
                        {formatCurrency(dayDetails.summary.avg_order_value, 0)}
                      </span>
                    </div>
                    <div className="bg-white/[0.03] border border-white/5 rounded-2xl p-4">
                      <span className="text-[9px] uppercase text-white/40 font-black block">Day Cashflow</span>
                      <span
                        className={`text-xl font-black ${
                          dayDetails.summary.net_cashflow >= 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {formatCurrency(dayDetails.summary.net_cashflow, 0)}
                      </span>
                    </div>
                  </div>

                  {/* Item Breakdown */}
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-widest text-white/50 mb-3 flex items-center gap-2">
                      <ShoppingBag size={14} className="text-gold-vibrant" /> Items Sold on {dayDetails.date}
                    </h4>
                    {dayDetails.items_breakdown.length === 0 ? (
                      <p className="text-xs text-white/35">No items sold on this day.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {dayDetails.items_breakdown.map((item, idx) => (
                          <div
                            key={idx}
                            className="bg-white/[0.02] border border-white/5 rounded-2xl p-3.5 flex justify-between items-center text-xs"
                          >
                            <div>
                              <p className="font-bold text-white">{item.name}</p>
                              <p className="text-[10px] text-white/40">
                                {item.category} • {item.units_sold} sold
                              </p>
                            </div>
                            <span className="font-black text-gold-vibrant">
                              {formatCurrency(item.gross_revenue, 0)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Orders List */}
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-widest text-white/50 mb-3">
                      Orders ({dayDetails.orders.length})
                    </h4>
                    <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                      {dayDetails.orders.map((ord) => (
                        <div
                          key={ord.id}
                          className="bg-white/[0.02] border border-white/5 rounded-2xl p-4 space-y-2 text-xs"
                        >
                          <div className="flex flex-wrap justify-between items-center gap-2">
                            <div className="flex items-center gap-3">
                              <span className="font-black text-gold-vibrant">#ORD-{String(ord.id).padStart(3, '0')}</span>
                              <span className="text-white/40">
                                {new Date(ord.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white/5 text-[10px] uppercase text-white/60">
                                {ord.payment_method}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                                  ord.status === 'cancelled'
                                    ? 'bg-red-500/15 text-red-400'
                                    : 'bg-emerald-500/15 text-emerald-400'
                                }`}
                              >
                                {ord.status}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="font-black text-white text-sm mr-2">
                                {formatCurrency(ord.total_price, 0)}
                              </span>
                              {ord.status !== 'cancelled' ? (
                                <button
                                  onClick={() => handleCancelOrder(ord.id)}
                                  title="Cancel Order"
                                  className="p-1.5 rounded-lg bg-white/5 text-amber-400 hover:bg-amber-500 hover:text-black"
                                >
                                  <Ban size={13} />
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleRestoreOrderStatus(ord.id)}
                                  title="Reactivate Order"
                                  className="p-1.5 rounded-lg bg-white/5 text-emerald-400 hover:bg-emerald-500 hover:text-black"
                                >
                                  <RotateCcw size={13} />
                                </button>
                              )}
                              <button
                                onClick={() => handleSoftDeleteOrder(ord.id)}
                                title="Archive Order"
                                className="p-1.5 rounded-lg bg-white/5 text-red-400 hover:bg-red-500 hover:text-white"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          <div className="text-[11px] text-white/50 flex flex-wrap gap-x-4 gap-y-1">
                            {ord.items.map((it, idx) => (
                              <span key={idx}>
                                {it.quantity}× {it.name} ({formatCurrency(it.unit_price, 0)})
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DailySalesHistory;
